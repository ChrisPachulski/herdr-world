// The Doctor's bedroom, which is also the zero room: a round room of sandy plaster set with lit
// roundels in sculpted bronze rims, under a low dome of mauve plaster between polished ribs, lit from
// a slowly turning oculus of Gallifreyan script. It is dressed: a carved four-poster of turned walnut
// hung with embroidered curtains tied back in rope, over a quilted coverlet and heaped cushions; a
// travelling trunk at its foot on a round rug; a buttoned green wingback with a side table, its lamp
// and its tea by a full bookcase; a writing desk under the bronze-framed round window on a nebula; and
// framed pictures between the roundels. In the middle is the zero field, a tube of rose light let into
// the stone, where a few small things float and turn and never land. The doors slide apart as the
// owner comes to them. Its shapes and skins are drawn in props/bedroom-kit.js; the light its lamps lay
// on the wall, the dome and the floor is painted from where the lamps stand, and the floor's polish
// mirrors the roundels where they hang.
import { glade } from './under-spares.js';
import { THREE, std, basic, canvasTex, glow } from '../../../../storyboard/rig.js';
import { wear, cheaperLamps, occlude, palette, surroundings } from '../../../../storyboard/shipkit.js';
import { LOW } from './glowing.js';
import { TAU, heap, gallifreyan } from '../kit.js';
import { LEVEL, ZERO, AREAS, BEDROOM, tollAt, ARCH } from '../plan.js';
import { outline, standing } from './corridors.js';
import { loadProp, loadPicture, placed } from '../props/props.js';
import {
  hash, sheet, turned, bead, block, moulding, bar, plump, crew, curtain, cover, thrown, fringe, trailing, book, SPINES,
  dataTex, skinned, drawPlaster, drawBronze, drawWalnut, drawDrape, drawQuilt, drawThrow, drawLinen, drawBrocade, drawHide, drawSpines, drawChina, drawPlaid, drawRope, lampedRoom,
} from '../props/bedroom-kit.js';

const [CX, CZ] = ZERO.at;
const R = ZERO.r;
const WALL = 4.0;                                   // the wall's height, where the dome starts
const DOME = 6.5;                                   // the radius of the dome's sphere
const BASE = LEVEL + WALL - Math.sqrt(DOME * DOME - R * R);
const RIM = Math.asin(R / DOME);                    // the dome's foot, as an angle from its top
const EYE = 0.2;                                    // the oculus, as an angle from the dome's top
const PLATE = 1.6;                                  // half the flat wall the doors are framed in, out to where the round wall meets it
const GAP = Math.asin(PLATE / R);                   // half the opening in the round wall the flat wall fills
// How high the opening in the wall goes: over the crown of the round-headed doorway it frames.
const LINTEL = ARCH.tall + 0.2;
const COVE = LINTEL + 0.42;                         // where the plaster over the flat wall has swept back to the round one
const FIELD = 1.25;                                 // the zero field's radius
const at = (a, r, y) => [CX + r * Math.sin(a), y, CZ + r * Math.cos(a)];
const anchors = AREAS.find((entry) => entry.id === 'zero').anchors;
const SHIP = 'tardis-zero';                         // the wear's own fill, programs and reflections for this room (storyboard/wear)
const BOOKCASE = [1.95, 2.75];                      // the bookcase's reach round the wall, as angles
const BAYS = 3;
const CASE = { front: 4.58, back: 4.94, tall: 2.4, shelves: [0.15, 0.585, 1.02, 1.455, 1.89], shelf: 0.036 };
const TABLE = { at: at(1.93, 3.4, LEVEL), top: 0.66, r: 0.3 };      // the little table by the wingback
const CHAIR = { a: 2.35, r: 3.25 };
const DESK = 0.8;                                   // the desk's top
const WINDOW = [CX, LEVEL + 1.95, CZ - R + 0.11];
const BEDLAMP = [CX - 3.42, LEVEL + 1.48, CZ - 2.56];
const TABLELAMP = [TABLE.at[0] - 0.02, LEVEL + TABLE.top + 0.5, TABLE.at[2] - 0.06];
const DESKLAMP = [BEDROOM.desk.at[0] + 0.72, LEVEL + DESK + 0.36, BEDROOM.desk.at[1] - 0.02];

///////////////
// The roundels
///////////////

// The roundels sit round the wall 25 to the turn in six rows, every other row half a place on. Those
// the doorway, the bookcase, the round window or the big chart would hide are left out.
const TILE = TAU / 25;
const ROW = 0.61;
const ROUNDELS = (() => {
  const all = [];
  for (let row = 0; row < 6; row += 1) for (let k = 0; k < 25; k += 1) {
    const u = k + (row % 2 ? 0 : 0.5);
    const a = u * TILE;
    const y = ROW * (row + 1);
    const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (off < GAP + 0.075 && y < LINTEL + 0.33) continue;
    if (a > BOOKCASE[0] - 0.03 && a < BOOKCASE[1] + 0.03 && y < 2.2) continue;
    const from = Math.hypot(Math.sin(a) * R, y - 1.95);
    if (Math.cos(a) < 0 && from < 0.9) continue;
    if (Math.abs(u - 14) < 0.2 && Math.abs(y - 2.44) < 0.2) continue;
    if (Math.abs(u - 12.5) < 1.2 && y < 0.9) continue;      // the desk stands before them
    all.push([a, y]);
  }
  return all;
})();

// A roundel's rim engraved: a reeded band between two plain mouldings, a boss at each quarter.
function drawRim(pen, w, h, what) {
  const flat = (v0, v1, colour, height, shine) => {
    pen.fillStyle = what === 'colour' ? colour : what === 'height' ? height : shine;
    pen.fillRect(0, v0 * h, w, (v1 - v0) * h);
  };
  flat(0, 1, '#7E5630', 'rgb(128,128,128)', 'rgb(0,105,165)');
  flat(0.2, 0.62, '#4A2F1A', 'rgb(70,70,70)', 'rgb(0,150,110)');
  for (let k = 0; k < 18; k += 1) {
    const x = ((k + 0.5) / 18) * w;
    pen.fillStyle = what === 'colour' ? '#8A6236' : what === 'height' ? 'rgb(190,190,190)' : 'rgb(0,95,170)';
    pen.fillRect(x - w * 0.013, h * 0.24, w * 0.026, h * 0.34);
  }
  flat(0.62, 0.7, '#8E6438', 'rgb(200,200,200)', 'rgb(0,90,180)');
  flat(0.86, 1, '#5A3A1E', 'rgb(90,90,90)', 'rgb(0,120,140)');
  pen.fillStyle = what === 'colour' ? '#B8864C' : what === 'height' ? 'rgb(235,235,235)' : 'rgb(0,85,185)';
  pen.beginPath();
  pen.ellipse(w * 0.5, h * 0.41, w * 0.045, h * 0.19, 0, 0, TAU);
  pen.fill();
  if (what !== 'colour') return;
  for (let k = 0; k < 160; k += 1) {
    pen.fillStyle = k % 2 ? 'rgba(20,10,4,0.16)' : 'rgba(220,170,110,0.1)';
    pen.fillRect(hash(k * 1.9) * w, hash(k * 3.1) * h, w * 0.02, h * 0.05);
  }
}

// The lit glass: frosted and warm, a small hot heart, amber at its rim. Drawn to be seen as it is.
function drawLens(pen, w, h) {
  const c = w / 2;
  const lit = pen.createRadialGradient(c, c, 0, c, c, c);
  for (const [t, ink] of [[0, '#FFF3D6'], [0.06, '#FFDFAE'], [0.18, '#FCC48C'], [0.45, '#F0B07A'], [0.78, '#DE9764'], [0.93, '#B66E40'], [1, '#74401F']]) lit.addColorStop(t, ink);
  pen.fillStyle = lit;
  pen.fillRect(0, 0, w, h);
  // Clouds in the glass.
  for (let k = 0; k < 50; k += 1) {
    const [x, y, r] = [hash(k * 1.3) * w, hash(k * 2.7) * h, w * (0.04 + 0.1 * hash(k * 3.9))];
    const cloud = pen.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, k % 2 ? 'rgba(255,240,214,0.12)' : 'rgba(190,110,60,0.08)');
    cloud.addColorStop(1, 'rgba(255,220,180,0)');
    pen.fillStyle = cloud;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}

function roundels(pile, mats) {
  const section = [[0.279, 0], [0.268, 0.04], [0.218, 0.036], [0.206, 0.014], [0.186, 0.012]];
  const sides = LOW ? 12 : 24;
  const rim = sheet(sides, section.length - 1, (u, v) => {
    const [r, z] = section[Math.round(v * (section.length - 1))];
    const a = u * TAU;
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  }, (u, v) => [u * 4, [1, 0.8, 0.3, 0.12, 0][Math.round(v * 4)]], true);
  const lens = new THREE.CircleGeometry(0.192, sides).translate(0, 0, 0.013);
  const tint = new THREE.Color();
  ROUNDELS.forEach(([a, y], k) => {
    const spot = at(a, R - 0.004, LEVEL + y);
    pile.put(mats.rim, rim, spot, [0, a + Math.PI, 0]);
    // Each lamp its own strength, those by the floor a little lower.
    const s = 0.9 + 0.12 * hash(k * 7.3) - (y < 0.7 ? 0.08 : 0);
    pile.put(mats.lens, lens, spot, [0, a + Math.PI, 0], [1, 1, 1], tint.setRGB(s, s * (0.97 + 0.03 * hash(k)), s * (0.93 + 0.08 * hash(k * 3.3))));
  });
}

///////////////
// Light laid on the room
///////////////

// A soft ellipse of ink on a light's drawing.
function blot(pen, x, y, rx, ry, ink, a, hold = 0) {
  pen.save();
  pen.translate(x, y);
  pen.scale(rx, ry);
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, 'rgba(' + ink + ',' + a + ')');
  if (hold) light.addColorStop(hold, 'rgba(' + ink + ',' + a * 0.92 + ')');
  light.addColorStop(hold + (1 - hold) * 0.4, 'rgba(' + ink + ',' + a * 0.42 + ')');
  light.addColorStop(hold + (1 - hold) * 0.72, 'rgba(' + ink + ',' + a * 0.1 + ')');
  light.addColorStop(1, 'rgba(' + ink + ',0)');
  pen.fillStyle = light;
  pen.fillRect(-1, -1, 2, 2);
  pen.restore();
}

// What the roundels and the three lamps throw on the wall, unrolled: a small amber pool close round each
// roundel, dying to brown within its own width; the bed's lamp and the tea table's; and shade, from the
// rail down, under the cornice, behind what stands against it and deep under the desk.
function drawWallLight(pen, w, h) {
  const px = w / (TAU * R);
  const py = h / WALL;
  const across = (a) => (a / TAU) * w;
  const up = (y) => (1 - y / WALL) * h;
  const lay = (a, y, rx, ry, ink, k, hold) => { for (const d of [-w, 0, w]) blot(pen, across(a) + d, up(y), rx * px, ry * py, ink, k, hold); };
  pen.fillStyle = 'rgb(82,56,37)';
  pen.fillRect(0, 0, w, h);
  // Uneven, as light from many small lamps is.
  for (let k = 0; k < 60; k += 1) lay(hash(k * 3.7) * TAU, hash(k * 5.9) * WALL, 1.0 + 1.2 * hash(k * 2.3), 0.8 + 0.8 * hash(k * 7.1), k % 2 ? '78,53,34' : '108,76,50', 0.2);
  // Shade first, so the pools shine out of it.
  const shade = pen.createLinearGradient(0, 0, 0, h);
  for (const [t, k] of [[0, 0.8], [0.03, 0.5], [0.09, 0.16], [0.22, 0], [0.62, 0], [0.765, 0.1], [0.78, 0.08], [0.93, 0.22], [1, 0.95]]) shade.addColorStop(t, 'rgba(22,9,4,' + k + ')');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  lay(TAU - 1.7, 2.6, 3.2, 2.8, '22,9,4', 0.36);
  lay(TAU - 0.8, 2.0, 3.2, 2.8, '22,9,4', 0.26);
  lay(1.3, 1.2, 2.2, 1.8, '22,9,4', 0.26);
  lay(1.45, 2.3, 2.6, 2.4, '22,9,4', 0.34);
  pen.globalCompositeOperation = 'lighter';
  ROUNDELS.forEach(([a, y], k) => {
    const dim = y < 0.9 ? 0.7 : y > 2.9 ? 0.8 : a > TAU - 2.6 && a < TAU - 0.9 ? 0.48 : a > 0.7 && a < 1.95 ? 0.6 : 1;
    lay(a + 0.004, y - 0.06, 0.86, 0.86, '150,98,54', dim * (0.4 + 0.18 * hash(k * 3.1)), 0.24);
    lay(a, y - 0.3, 0.4, 0.44, '140,86,42', dim * 0.45 * hash(k * 5.7));
  });
  lay(Math.atan2(BEDLAMP[0] - CX, BEDLAMP[2] - CZ) + TAU, 1.5, 1.35, 1.2, '176,114,58', 0.3);
  lay(1.86, 1.2, 0.8, 0.95, '176,120,72', 0.45);
  lay(Math.PI - 0.16, 1.15, 0.5, 0.45, '190,112,50', 0.5);
  pen.globalCompositeOperation = 'source-over';
  // The rim's own shadow close about it, heavier below.
  for (const [a, y] of ROUNDELS) lay(a, y - 0.025, 0.345, 0.35, '20,8,3', 0.9, 0.74);
  // Against the wall: the bed's head, the bookcase's ends, and the desk with its dark knees.
  lay(Math.atan2(-3.9, -1.2) + TAU, 0.7, 1.4, 0.9, '14,6,3', 0.5, 0.3);
  for (const a of BOOKCASE) lay(a, 1.1, 0.24, 1.8, '12,5,2', 0.8, 0.1);
  lay(Math.PI, 0.32, 1.62, 0.56, '12,5,2', 0.97, 0.55);
  const foot = pen.createLinearGradient(0, h * 0.955, 0, h);
  foot.addColorStop(0, 'rgba(12,5,2,0)');
  foot.addColorStop(1, 'rgba(12,5,2,0.9)');
  pen.fillStyle = foot;
  pen.fillRect(0, h * 0.955, w, h * 0.045);
}

// The dome's: amber light rising from behind the cornice, one gleam to a panel, brightest close over the
// bronze and gone a third of the way up; the ribs' shade beside them; and the oculus's own pale light
// round the top.
function drawDomeLight(pen, w, h) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  for (const [t, ink] of [[0, 'rgb(142,130,150)'], [0.09, 'rgb(110,94,102)'], [0.3, 'rgb(104,87,92)'], [0.65, 'rgb(114,93,94)'], [0.88, 'rgb(122,94,86)'], [1, 'rgb(116,86,72)']]) fall.addColorStop(t, ink);
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  const c = w / 12;
  for (let k = 0; k < 12; k += 1) for (let j = 0; j < 5; j += 1) blot(pen, (k + hash(k * 7 + j)) * c, h * hash(k * 3 + j * 1.7), c * 0.3, h * 0.16, j % 2 ? '104,82,82' : '44,32,34', 0.22);
  pen.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 12; k += 1) {
    const x = (k + 0.5 + (hash(k * 3.1) - 0.5) * 0.26) * c;
    blot(pen, x, h * 0.99, c * 0.5, h * 0.62, '122,88,72', 0.6);
    blot(pen, x, h * 0.9, c * 0.42, h * 0.4, '172,98,62', 0.62);
    blot(pen, x + c * 0.05, h * 0.84, c * 0.24, h * 0.24, '176,98,52', 0.42);
  }
  pen.globalCompositeOperation = 'source-over';
  for (let k = 0; k <= 12; k += 1) {
    const edge = pen.createLinearGradient((k - 0.1) * c, 0, (k + 0.1) * c, 0);
    edge.addColorStop(0, 'rgba(18,9,7,0)');
    edge.addColorStop(0.5, 'rgba(18,9,7,0.85)');
    edge.addColorStop(1, 'rgba(18,9,7,0)');
    pen.fillStyle = edge;
    pen.fillRect((k - 0.1) * c, 0, c * 0.2, h);
  }
  const foot = pen.createLinearGradient(0, h * 0.965, 0, h);
  foot.addColorStop(0, 'rgba(20,8,4,0)');
  foot.addColorStop(1, 'rgba(20,8,4,0.8)');
  pen.fillStyle = foot;
  pen.fillRect(0, h * 0.965, w, h * 0.035);
}

// The floor's: pools under the lamps and along the wall's foot, and the shade everything on it stands in.
function drawFloorLight(pen, w) {
  const c = w / 2;
  const px = c / R;
  const lay = (x, z, rx, rz, ink, k, hold) => blot(pen, c + x * px, c + z * px, rx * px, rz * px, ink, k, hold);
  pen.fillStyle = 'rgb(98,84,76)';
  pen.fillRect(0, 0, w, w);
  pen.globalCompositeOperation = 'lighter';
  const spot = (p) => [p[0] - CX, p[2] - CZ];
  lay(...spot(TABLELAMP), 2.0, 2.0, '186,132,90', 0.8);
  lay(...spot(BEDLAMP), 1.8, 1.8, '186,132,90', 0.7);
  lay(-0.9, -3.4, 1.2, 0.9, '150,104,72', 0.5);
  lay(0, 0.3, 2.0, 2.0, '168,146,146', 0.36, 0.3);
  // Gleams drawn out toward whoever comes in, as the wall's lamps lie along polished stone.
  for (const [x, z, k] of [[1.7, -0.25, 0.8], [3.2, -0.2, 0.75], [2.45, 0.7, 0.6], [2.9, 1.7, 0.6], [-2.0, 1.25, 0.75], [-2.9, 1.9, 0.6], [1.5, 1.7, 0.5], [0.75, -1.9, 0.5]]) {
    const a = Math.atan2(x, z - 4.2);
    for (let j = -3; j <= 3; j += 1) lay(x - Math.sin(a) * j * 0.13, z - Math.cos(a) * j * 0.13, 0.2, 0.22, '226,142,78', k * 0.8 * (1 - Math.abs(j) / 4));
    lay(x, z, 0.6, 0.75, '150,96,60', k * 0.5);
  }
  for (let k = 0; k < 25; k += 1) lay(Math.sin(k * TILE) * 4.6, Math.cos(k * TILE) * 4.6, 0.6, 0.6, '130,80,42', 0.4);
  pen.globalCompositeOperation = 'source-over';
  const dark = '10,5,3';
  lay(0.55, -2.75, 1.3, 0.75, dark, 0.7, 0.4);
  lay(-2.6, -1.2, 1.75, 1.45, dark, 0.92, 0.55);
  lay(BEDROOM.trunk.at[0] - CX, BEDROOM.trunk.at[1] - CZ, 0.72, 0.76, dark, 0.9, 0.5);
  lay(BEDROOM.desk.at[0] - CX, BEDROOM.desk.at[1] - CZ - 0.1, 1.5, 0.75, dark, 0.85, 0.45);
  lay(BEDROOM.seat.at[0] - CX, BEDROOM.seat.at[1] - CZ, 0.42, 0.42, dark, 0.75, 0.3);
  lay(Math.sin(CHAIR.a) * CHAIR.r, Math.cos(CHAIR.a) * CHAIR.r, 0.98, 0.98, dark, 0.92, 0.5);
  lay(TABLE.at[0] - CX, TABLE.at[2] - CZ, 0.42, 0.42, dark, 0.8, 0.35);
  lay(anchors.fobwatch.at[0] - CX, anchors.fobwatch.at[2] - CZ, 0.42, 0.42, dark, 0.75, 0.35);
  // Close about each foot, darker still.
  const d = BEDROOM.desk;
  for (const x of [0.03, 0.55]) for (const s of [-1, 1]) for (const z of [-1, 1]) lay(d.at[0] - CX + s * (d.half[0] - x), d.at[1] - CZ + z * 0.26, 0.09, 0.09, dark, 0.85, 0.3);
  for (let k = 0; k < 4; k += 1) { const a = CHAIR.a - 0.12 + Math.PI / 4 + (k * Math.PI) / 2; lay(Math.sin(CHAIR.a) * CHAIR.r + Math.sin(a) * 0.62, Math.cos(CHAIR.a) * CHAIR.r + Math.cos(a) * 0.62, 0.12, 0.12, dark, 0.85, 0.3); }
  lay(TABLE.at[0] - CX, TABLE.at[2] - CZ, 0.26, 0.26, dark, 0.85, 0.6);
  for (let k = 0; k <= 12; k += 1) {
    const a = BOOKCASE[0] + ((BOOKCASE[1] - BOOKCASE[0]) * k) / 12;
    lay(Math.sin(a) * 4.8, Math.cos(a) * 4.8, 0.55, 0.55, dark, 0.5, 0.3);
  }
}

///////////////
// The floor
///////////////

// Broad brown flags laid in two rings round the zero field, fine dark seams between them, each its
// own shade, clouded and finely crazed. Its colour, or its gloss (green how rough, blue how metal).
function drawStone(what) {
  return (pen, w) => {
    const c = w / 2;
    const px = c / R;
    const shine = what === 'gloss';
    pen.fillStyle = shine ? 'rgb(0,64,90)' : '#775844';
    pen.fillRect(0, 0, w, w);
    const joints = [];
    const flag = (r0, r1, a0, a1, k) => {
      const tone = 0.84 + 0.32 * hash(k * 1.9);
      pen.fillStyle = shine ? 'rgb(0,' + Math.round(50 + 26 * hash(k * 2.7)) + ',90)' : 'rgb(' + [122, 89, 66].map((v, i) => Math.round(v * tone * (1 + 0.05 * (hash(k * 5 + i) - 0.5)))).join(',') + ')';
      pen.beginPath();
      pen.arc(c, c, r1 * px, a0, a1);
      pen.arc(c, c, r0 * px, a1, a0, true);
      pen.closePath();
      pen.fill();
      joints.push([a0, r0, r1]);
    };
    [[1.68, 3.35, 11, 0.32], [3.35, R + 0.2, 17, 0.1]].forEach(([r0, r1, n, turn], i) => {
      for (let s = 0; s < n; s += 1) flag(r0, r1, ((s + turn) / n) * TAU, ((s + 1 + turn) / n) * TAU, i * 40 + s);
    });
    // Clouds in the stone.
    for (let m = 0; m < 900; m += 1) {
      const [x, y, r] = [hash(m * 1.7) * w, hash(m * 2.3) * w, (0.05 + 0.22 * hash(m * 3.1)) * px];
      const cloud = pen.createRadialGradient(x, y, 0, x, y, r);
      const ink = shine ? (m % 2 ? '0,60,0' : '0,150,0') : m % 2 ? '56,38,28' : '168,132,104';
      cloud.addColorStop(0, 'rgba(' + ink + ',' + (shine ? 0.35 : 0.1) + ')');
      cloud.addColorStop(1, 'rgba(' + ink + ',0)');
      pen.fillStyle = cloud;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // Its grain: fine short flecks, none long enough to read as a mark.
    for (let m = 0; m < 26000; m += 1) {
      const s = (0.003 + 0.011 * hash(m * 5.1)) * px;
      pen.fillStyle = shine ? (m % 2 ? 'rgba(0,150,0,0.2)' : 'rgba(0,40,0,0.2)') : m % 2 ? 'rgba(40,20,10,0.13)' : 'rgba(214,146,96,0.1)';
      pen.fillRect(hash(m * 1.31) * w, hash(m * 2.77) * w, s * (m % 4 < 2 ? 1 : 0.4), s * (m % 4 < 2 ? 0.4 : 1));
    }
    const seam = (path) => {
      for (const [ink, wide] of shine ? [['rgba(0,220,0,0.9)', 0.016]] : [['rgba(206,164,124,0.3)', 0.022], ['rgba(24,13,8,0.95)', 0.01]]) {
        pen.strokeStyle = ink;
        pen.lineWidth = wide * px;
        pen.beginPath();
        path();
        pen.stroke();
      }
    };
    for (const [a, r0, r1] of joints) seam(() => { pen.moveTo(c + Math.cos(a) * r0 * px, c + Math.sin(a) * r0 * px); pen.lineTo(c + Math.cos(a) * r1 * px, c + Math.sin(a) * r1 * px); });
    seam(() => pen.arc(c, c, 3.35 * px, 0, TAU));
  };
}

const DISC = 1.72;                                  // the round of inlaid stone the zero field is set in
// The stone inside and round the zero ring: bronze bands let into it, and circles of the ship's own
// script inlaid in thin bronze, no two the same size.
function drawInlay(what) {
  return (pen, w) => {
    const c = w / 2;
    const px = c / DISC;
    const shine = what === 'gloss';
    pen.fillStyle = shine ? 'rgb(0,56,80)' : '#8A7C80';
    pen.fillRect(0, 0, w, w);
    for (let m = 0; m < 260; m += 1) {
      const [x, y, r] = [hash(m * 1.7) * w, hash(m * 2.3) * w, (0.05 + 0.25 * hash(m * 3.1)) * px];
      const cloud = pen.createRadialGradient(x, y, 0, x, y, r);
      const ink = shine ? (m % 2 ? '0,50,0' : '0,140,0') : m % 2 ? '60,42,32' : '172,138,110';
      cloud.addColorStop(0, 'rgba(' + ink + ',' + (shine ? 0.35 : 0.13) + ')');
      cloud.addColorStop(1, 'rgba(' + ink + ',0)');
      pen.fillStyle = cloud;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let m = 0; m < 14000; m += 1) {
      const s = (0.002 + 0.009 * hash(m * 5.1)) * px;
      pen.fillStyle = shine ? (m % 2 ? 'rgba(0,150,0,0.2)' : 'rgba(0,40,0,0.2)') : m % 2 ? 'rgba(40,20,10,0.13)' : 'rgba(214,150,104,0.1)';
      pen.fillRect(hash(m * 1.31) * w, hash(m * 2.77) * w, s * (m % 4 < 2 ? 1 : 0.4), s * (m % 4 < 2 ? 0.4 : 1));
    }
    // Outside the ring of light it is the floor's own brown.
    if (!shine) {
      const edge = pen.createRadialGradient(c, c, 1.2 * px, c, c, 1.42 * px);
      edge.addColorStop(0, 'rgba(113,82,62,0)');
      edge.addColorStop(1, 'rgba(113,82,62,0.9)');
      pen.fillStyle = edge;
      pen.fillRect(0, 0, w, w);
    }
    // A line of bronze let into the stone, a dark hair either side of it.
    const inlaid = (wide, path, bright = false) => {
      const inks = shine ? [['rgb(0,70,120)', 1]] : bright ? [['rgba(48,28,16,0.6)', 1.6], ['#B47C3E', 1], ['rgba(240,186,112,0.8)', 0.4]] : [['rgba(52,33,23,0.4)', 1.5], ['#80593C', 1], ['rgba(206,150,94,0.4)', 0.3]];
      for (const [ink, k] of inks) {
        pen.strokeStyle = ink;
        pen.lineWidth = Math.max(1, wide * k * px);
        pen.beginPath();
        path();
        pen.stroke();
      }
    };
    const ring = (x, z, r, wide = 0.014) => inlaid(wide, () => pen.arc(c + x * px, c + z * px, r * px, 0, TAU));
    const line = (x0, z0, x1, z1) => inlaid(0.012, () => { pen.moveTo(c + x0 * px, c + z0 * px); pen.lineTo(c + x1 * px, c + z1 * px); });
    const dot = (x, z, r) => {
      pen.fillStyle = shine ? 'rgb(0,80,120)' : '#7A5236';
      pen.beginPath();
      pen.arc(c + x * px, c + z * px, r * px, 0, TAU);
      pen.fill();
    };
    for (const [r, wide] of [[1.4, 0.011], [1.47, 0.011], [1.64, 0.018]]) inlaid(wide, () => pen.arc(c, c, r * px, 0, TAU), true);
    ring(0, 0, 1.1, 0.012);
    for (const [x, z, r] of [[-0.3, -0.62, 0.33], [0.42, -0.7, 0.16], [-0.47, 0.02, 0.32], [0.04, -0.1, 0.24], [0.47, 0.2, 0.27], [-0.02, 0.62, 0.36], [-0.62, 0.52, 0.17]]) ring(x, z, r);
    ring(-0.02, 0.62, 0.22, 0.01);
    ring(-0.47, 0.02, 0.1, 0.01);
    for (const [x, z, r] of [[-0.34, -0.72, 0.05], [0.55, 0.24, 0.05], [0.1, 0.74, 0.045], [-0.62, 0.52, 0.04]]) dot(x, z, r);
    for (const l of [[0.72, 0.3, 1.02, 0.42], [-0.6, -0.76, -0.76, -0.8], [0.58, -0.74, 0.76, -0.8], [-0.78, 0.1, -1.09, 0.14], [-0.02, 0.98, -0.02, 1.1], [0.27, -0.1, 0.24, 0.05]]) line(...l);
  };
}

// The cool light through the round window on the stones before the desk, crossed by the window's bars.
function drawMoon(pen, w) {
  const c = w / 2;
  const px = c / R;
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, w);
  pen.save();
  pen.translate(c + 0.55 * px, c - 2.75 * px);
  pen.transform(1.15, 0, -0.35, 0.62, 0, 0);
  const pane = pen.createRadialGradient(0, 0, 0, 0, 0, 0.95 * px);
  for (const [t, k] of [[0, 0.62], [0.55, 0.55], [0.82, 0.3], [1, 0]]) pane.addColorStop(t, 'rgba(8,128,176,' + Math.min(1, k * 1.5) + ')');
  pen.fillStyle = pane;
  pen.fillRect(-px, -px, 2 * px, 2 * px);
  pen.strokeStyle = 'rgba(0,0,0,0.8)';
  pen.lineWidth = 0.05 * px;
  for (const r of [0.6]) { pen.beginPath(); pen.arc(0, 0, r * px, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 8; k += 1) { pen.beginPath(); pen.moveTo(Math.cos(k * TAU / 8) * 0.6 * px, Math.sin(k * TAU / 8) * 0.6 * px); pen.lineTo(Math.cos(k * TAU / 8) * px, Math.sin(k * TAU / 8) * px); pen.stroke(); }
  pen.lineWidth = 0.03 * px;
  for (let k = 0; k < 5; k += 1) { pen.beginPath(); pen.arc((hash(k) - 0.5) * px, (hash(k * 3) - 0.5) * px, (0.2 + 0.4 * hash(k * 7)) * px, 0, TAU); pen.stroke(); }
  pen.restore();
}

function floors(room, mats) {
  const lie = (geometry, material, y) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(CX, LEVEL + y, CZ);
    room.add(mesh);
    return mesh;
  };
  const light = canvasTex(LOW ? 256 : 512, LOW ? 256 : 512, drawFloorLight);
  mats.stone.lightMap = light;
  mats.inlay.lightMap = light;
  mats.stone.lightMapIntensity = mats.inlay.lightMapIntensity = 2.0;
  // The inlaid round reads the room's light where it lies in it.
  const disc = new THREE.CircleGeometry(DISC, 72).rotateX(-Math.PI / 2);
  const uv = disc.attributes.uv;
  disc.setAttribute('uv1', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => [0.5 + (uv.getX(i) - 0.5) * (DISC / R), 0.5 + (uv.getY(i) - 0.5) * (DISC / R)]).flat(), 2));
  const whole = new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2);
  whole.setAttribute('uv1', whole.attributes.uv.clone());
  light.channel = 1;
  lie(whole, mats.stone, 0.002);
  lie(disc, mats.inlay, 0.005);
}

// The polish on the flags: each lit roundel mirrored in them where the eye would see it, drawn out
// toward the eye and broken a little by the stone, stronger the lower the look. Worked out from where
// the eye's look, turned back up by the floor, meets the round wall, or the bed, the desk, the trunk, the
// chair or the bookcase before it. Added over the stone, under the rug; not at the lowest graphics level.
function sheen(room) {
  if (LOW) return [];
  const f = (value) => value.toFixed(3);
  const box = ([x, z], [hx, hz], tall) => 'struck(o, r, vec3(' + [x - hx, 0, z - hz].map(f).join(', ') + '), vec3(' + [x + hx, tall, z + hz].map(f).join(', ') + '))';
  const own = (p) => [p[0] - CX, p[1] - CZ];
  const own3 = (p) => [p[0] - CX, p[1] - LEVEL, p[2] - CZ].map(f).join(', ');
  const things = [box([-2.6, -1.2], [1.2, 0.95], 0.75), box(own(BEDROOM.desk.at), BEDROOM.desk.half, 0.82), box(own(BEDROOM.trunk.at), [0.36, 0.44], 0.5), box([Math.sin(CHAIR.a) * CHAIR.r, Math.cos(CHAIR.a) * CHAIR.r], [0.42, 0.42], 1.15)];
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 seen; void main() { vec4 world = modelMatrix * vec4(position, 1.0); seen = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }',
    fragmentShader: `
      varying vec3 seen;
      float noise(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
      float soft(vec2 p) { vec2 k = fract(p); k = k * k * (3.0 - 2.0 * k); return mix(mix(noise(p), noise(p + vec2(1.0, 0.0)), k.x), mix(noise(p + vec2(0.0, 1.0)), noise(p + 1.0), k.x), k.y); }
      float struck(vec3 o, vec3 r, vec3 low, vec3 high) {
        vec3 a = (low - o) / r;
        vec3 b = (high - o) / r;
        vec3 n = min(a, b);
        vec3 x = max(a, b);
        float near = max(max(n.x, n.y), n.z);
        float far = min(min(x.x, x.y), x.z);
        return smoothstep(-0.02, 0.7, far - max(near, 0.0));
      }
      void main() {
        vec3 v = normalize(cameraPosition - seen);
        vec3 r = vec3(-v.x, max(v.y, 0.01), -v.z);
        vec3 o = seen - vec3(${f(CX)}, ${f(LEVEL)}, ${f(CZ)});
        // The stone is not flat: its trowelled face turns the look a little, more across than along.
        vec2 way = normalize(r.xz);
        float rough = soft(o.xz * 9.0) - 0.5 + 0.5 * (soft(o.xz * 23.0) - 0.5);
        r.xz += vec2(-way.y, way.x) * rough * 0.028;
        r.y *= 1.0 + 0.16 * (soft(o.zx * 13.0) - 0.5);
        float a2 = dot(r.xz, r.xz);
        float b = dot(o.xz, r.xz);
        float t = (-b + sqrt(max(0.0, b * b - a2 * (dot(o.xz, o.xz) - ${f(R * R)})))) / a2;
        vec3 hit = o + r * t;
        float ang = atan(hit.x, hit.z);
        float round = ang < 0.0 ? ang + 6.283185 : ang;
        float lit = 0.0;
        float row0 = floor(hit.y / ${f(ROW)});
        for (int i = -1; i <= 2; i++) {
          float row = row0 + float(i);
          if (row < 1.0 || row > 6.0) continue;
          float u = round / ${TILE.toFixed(6)} - (mod(row, 2.0) > 0.5 ? 0.5 : 0.0);
          vec2 d = vec2((u - floor(u + 0.5)) * ${f(TILE * R)}, hit.y - row * ${f(ROW)});
          d /= vec2(0.19 + 0.014 * t, 0.46 + 0.07 * t);
          lit += exp(-dot(d, d));
        }
        // No roundels in the doorway, nor where the bookcase or the furniture stands before the wall.
        lit *= 1.0 - smoothstep(${f(GAP + 0.05)}, ${f(GAP - 0.05)}, abs(ang)) * step(hit.y, ${f(LINTEL)});
        lit *= 1.0 - smoothstep(${f(BOOKCASE[0] - 0.05)}, ${f(BOOKCASE[0] + 0.05)}, round) * smoothstep(${f(BOOKCASE[1] + 0.05)}, ${f(BOOKCASE[1] - 0.05)}, round) * smoothstep(2.6, 2.3, hit.y) * 0.45;
        lit *= 1.0 - max(max(${things[0]}, ${things[1]}), max(${things[2]}, ${things[3]}));
        // The tea table's lamp and the bed's, each a long streak down the stone.
        for (int i = 0; i < 2; i++) {
          vec3 to = (i == 0 ? vec3(${own3(TABLELAMP)}) : vec3(${own3(BEDLAMP)})) - o;
          vec2 dir = r.xz / sqrt(a2);
          float along = dot(to.xz, dir);
          float side = to.x * dir.y - to.z * dir.x;
          float high = to.y - r.y * along / sqrt(a2);
          lit += step(0.0, along) * 0.8 * exp(-side * side / 0.05 - high * high / 0.5);
        }
        float glance = 0.2 + 0.8 * pow(1.0 - v.y, 1.8);
        float worn = 0.62 + 0.6 * soft(o.xz * 3.1 + 7.0);
        gl_FragColor = vec4(vec3(1.0, 0.66, 0.33) * min(min(lit, 1.0) * glance * worn * 0.75, 0.27), 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), material);
  mesh.position.set(CX, LEVEL + 0.0095, CZ);
  mesh.renderOrder = 1;
  mesh.name = 'tardis-zero-sheen';
  room.add(mesh);
  return [mesh];
}

///////////////
// Shell
///////////////

// The night outside the round window: a nebula of blue and violet, lit from within, and stars.
function night() {
  return canvasTex(LOW ? 256 : 768, LOW ? 256 : 768, (pen, w) => {
    pen.fillStyle = '#050614';
    pen.fillRect(0, 0, w, w);
    pen.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 150; k += 1) {
      const t = hash(k * 1.7);
      const [x, y] = [0.5 + 0.42 * (t * 2 - 1) + 0.13 * (hash(k * 2.9) - 0.5), 0.52 - 0.3 * (t * 2 - 1) + 0.42 * (hash(k * 4.3) - 0.5)];
      const ink = t > 0.62 ? '150,60,200' : t > 0.45 ? '90,70,210' : '26,96,190';
      blot(pen, x * w, y * w, (0.05 + 0.16 * hash(k * 5.1)) * w, (0.04 + 0.12 * hash(k * 6.7)) * w, ink, 0.1 + 0.12 * hash(k * 8.9));
    }
    blot(pen, 0.66 * w, 0.36 * w, 0.16 * w, 0.13 * w, '255,150,220', 0.55);
    blot(pen, 0.36 * w, 0.62 * w, 0.2 * w, 0.16 * w, '70,170,255', 0.4);
    blot(pen, 0.72 * w, 0.5 * w, 0.1 * w, 0.06 * w, '255,120,120', 0.35);
    pen.globalCompositeOperation = 'source-over';
    // Dust across it.
    for (let k = 0; k < 40; k += 1) blot(pen, hash(k * 9.1) * w, hash(k * 7.7) * w, (0.03 + 0.09 * hash(k * 3.3)) * w, 0.03 * w, '4,4,14', 0.35);
    for (let i = 0; i < 520; i += 1) {
      const [x, y, big] = [hash(i * 7.7) * w, hash(i * 9.1) * w, hash(i * 3.3) > 0.965];
      if (big) blot(pen, x, y, 0.014 * w, 0.014 * w, '190,210,255', 0.9);
      pen.fillStyle = 'rgba(255,' + (226 + Math.floor(hash(i) * 29)) + ',' + (214 + Math.floor(hash(i * 2) * 41)) + ',' + (0.35 + 0.65 * hash(i * 5.1)) + ')';
      pen.beginPath();
      pen.arc(x, y, (big ? 0.0032 : 0.0008 + 0.0014 * hash(i * 4.4)) * w, 0, TAU);
      pen.fill();
    }
  });
}

// The round wall, facing in, leaving out the door's opening below LINTEL: its plaster's coordinates in
// metres, and a second set, once round and once up, for the light laid on it.
function drum(parent, material) {
  const around = 78;                                // so the opening's edges fall just behind the flat wall's
  const heights = [0, 0.95, 2.0, LINTEL, COVE, WALL];
  const position = [];
  const normal = [];
  const uv = [];
  const once = [];
  const index = [];
  for (const h of heights) {
    for (let k = 0; k <= around; k += 1) {
      const a = (k / around) * TAU;
      position.push(...at(a, R, LEVEL + h));
      normal.push(-Math.sin(a), 0, -Math.cos(a));
      uv.push(-(k / around) * TAU * R, h);
      once.push(k / around, h / WALL);
    }
  }
  for (let i = 0; i < heights.length - 1; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const a = ((k + 0.5) / around) * TAU;
      if (heights[i] < COVE && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < GAP) continue;
      const p = i * (around + 1) + k;
      const q = p + around + 1;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(once, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// The dome in twelve panels that belly a little between polished ribs, a rounded cornice at its foot,
// and the oculus at its top, which turns.
function dome(room, pile, mats) {
  const cols = LOW ? 48 : 96;
  const shell = sheet(cols, 12, (u, v) => {
    const a = u * TAU;
    const t = EYE + (RIM - EYE) * v;
    const belly = 0.07 * Math.abs(Math.sin(u * 12 * Math.PI)) ** 0.8 * Math.sin(Math.min(1, v * 1.1) * Math.PI * 0.62);
    const r = DOME + belly;
    return [CX + Math.sin(a) * Math.sin(t) * r, BASE + Math.cos(t) * r, CZ + Math.cos(a) * Math.sin(t) * r];
  }, (u, v) => [u * 24, v * 5], true);
  shell.setAttribute('uv1', new THREE.Float32BufferAttribute(Array.from({ length: shell.attributes.uv.count }, (_, i) => [shell.attributes.uv.getX(i) / 24, 1 - shell.attributes.uv.getY(i) / 5]).flat(), 2));
  room.add(new THREE.Mesh(shell, mats.dome));
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const rib = Array.from({ length: 9 }, (_, k) => { const t = EYE + ((RIM - EYE) * k) / 8; return [Math.sin(a) * Math.sin(t) * (DOME - 0.02), Math.cos(t) * (DOME - 0.02), Math.cos(a) * Math.sin(t) * (DOME - 0.02)]; });
    pile.put(mats.bronze, bar(rib, 0.052, 14, 8), [CX, BASE, CZ]);
  }
  const cornice = (r, y, thick, sides) => pile.put(mats.bronze, torus(r, thick, sides, 90).rotateX(Math.PI / 2), [CX, LEVEL + y, CZ]);
  cornice(R - 0.05, WALL + 0.02, 0.088, 10);
  cornice(R - 0.03, WALL - 0.085, 0.03, 6);
  const rail = torus(R - 0.02, 0.028, 6, 80, TAU - 2 * GAP).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 - GAP);
  pile.put(mats.bronze, rail, [CX, LEVEL + 0.915, CZ]);
  const ring = DOME * Math.sin(EYE);
  const top = BASE + DOME * Math.cos(EYE);
  pile.put(mats.bronze, torus(ring, 0.1, 10, 90).rotateX(Math.PI / 2), [CX, top, CZ]);
  pile.put(mats.bronze, torus(ring - 0.11, 0.022, 5, 90).rotateX(Math.PI / 2), [CX, top - 0.03, CZ]);
  const script = canvasTex(512, 512, (pen, w) => {
    const light = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    light.addColorStop(0, '#EDE6FF');
    light.addColorStop(0.7, '#C2B6E6');
    light.addColorStop(1, '#8C80BE');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, w);
    gallifreyan(pen, w / 2, w / 2, w * 0.44, 'rgba(110, 96, 170, 0.75)', 5);
    for (const [x, y, r, seed] of [[0.27, 0.3, 0.11, 2], [0.74, 0.32, 0.09, 8], [0.7, 0.74, 0.1, 13]]) gallifreyan(pen, x * w, y * w, r * w, 'rgba(110, 96, 170, 0.6)', seed);
  });
  const eye = new THREE.Mesh(new THREE.CircleGeometry(ring, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: script, toneMapped: false }));
  eye.position.set(CX, top + 0.05, CZ);
  room.add(eye);
  return eye;
}

// The door's two leaves are one sheet of warm copper (the target's: a new penny in lamplight),
// pressed with dishes in the wall's honeycomb, each shaded as a bowl lit from above, a dark
// crescent under its upper rim and a lit lip along its lower; faint lilac lights lie between
// them. Its centre lens is glass pressed in rings, in a copper ring; the bar where the leaves
// meet stands proud. Drawn here for the door alone.
function copperDoor() {
  const s = 256;
  const draw = (lit) => (pen, w, h) => {
    pen.fillStyle = lit ? '#3E2E18' : '#C89A62';
    pen.fillRect(0, 0, w, h);
    if (!lit) {
      for (let k = 0; k < 240; k += 1) {
        pen.fillStyle = k % 2 ? 'rgba(255,222,176,0.05)' : 'rgba(90,40,12,0.06)';
        pen.fillRect(0, hash(k * 4.3) * h, w, 1 + 2 * hash(k * 7.1));
      }
    }
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
      const r = s * 0.36;
      if (lit) continue;
      pen.save();
      pen.beginPath();
      pen.arc(x, y, r, 0, TAU);
      pen.clip();
      pen.fillStyle = '#C0905A';
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      const shade = pen.createRadialGradient(x, y + r * 0.45, 0, x, y + r * 0.45, r * 1.45);
      shade.addColorStop(0, 'rgba(255,214,160,0.18)');
      shade.addColorStop(0.4, 'rgba(0,0,0,0)');
      shade.addColorStop(0.68, 'rgba(60,24,6,0.42)');
      shade.addColorStop(1, 'rgba(40,14,2,0.72)');
      pen.fillStyle = shade;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      pen.restore();
      pen.lineWidth = r * 0.08;
      pen.strokeStyle = 'rgba(255,232,190,0.85)';
      pen.beginPath();
      pen.arc(x, y, r * 0.97, Math.PI * 0.12, Math.PI * 0.88);
      pen.stroke();
      pen.lineWidth = r * 0.04;
      pen.strokeStyle = 'rgba(50,20,4,0.55)';
      pen.beginPath();
      pen.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9);
      pen.stroke();
    }
    if (lit) {
      // The lilac lights between the dishes, soft.
      for (const [x, y] of [[w / 2, 0], [0, h / 2], [w, h / 2], [w / 2, h]]) {
        const g = pen.createRadialGradient(x, y, 0, x, y, s * 0.4);
        g.addColorStop(0, 'rgba(210,170,250,0.22)');
        g.addColorStop(1, 'rgba(226,196,255,0)');
        pen.fillStyle = g;
        pen.fillRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8);
      }
    }
  };
  const sheet = std('#FFFFFF', { rough: 0.38, metal: 0.15, flat: false });
  sheet.map = canvasTex(512, 512, draw(false));
  sheet.emissiveMap = canvasTex(512, 512, draw(true));
  for (const map of [sheet.map, sheet.emissiveMap]) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1.25, 1.25);
  }
  sheet.emissive = new THREE.Color('#FFFFFF');
  sheet.emissiveIntensity = 1;
  const lens = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.5, '#E6DEFF');
    g.addColorStop(1, '#A898D8');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let k = 1; k < 9; k += 1) {
      pen.strokeStyle = k % 2 ? 'rgba(120,100,170,0.35)' : 'rgba(255,255,255,0.4)';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(w / 2, h / 2, k * 7, 0, TAU);
      pen.stroke();
    }
  }), toneMapped: false });
  const copper = std('#D49C5C', { rough: 0.3, metal: 0.35, flat: false, emissive: '#5A3C1C', ei: 1 });
  return { sheet, lens, copper };
}

// The door's frame, the corridor's own round, and two leaves that slide apart into the wall.
function doors(room, mats) {
  const look = [0, -1];
  const z = CZ + R - 0.27;
  const hole = outline('door', ZERO.door, ARCH.tall);
  const frame = new THREE.Shape([[PLATE, 0], [PLATE, LINTEL], [-PLATE, LINTEL], [-PLATE, 0], ...hole].map(([p, q]) => new THREE.Vector2(p, q)));
  // Lit as the round wall it is let into: each point takes the light painted at its own bearing.
  const lit = (geometry, place) => {
    const p = geometry.attributes.position;
    geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => { const [a, y] = place(p.getX(i), p.getY(i), p.getZ(i)); return [a / TAU, y / WALL]; }).flat(), 2));
    return geometry;
  };
  // The flat wall faces -z: its own x runs the other way round the room.
  const plate = new THREE.Mesh(lit(new THREE.ShapeGeometry(frame, 1), (x, y) => [Math.asin(-x / R), y]), mats.plaster);
  plate.matrixAutoUpdate = false;
  plate.matrix.copy(standing([CX, LEVEL, z], look));
  room.add(plate);
  // Over it the plaster sweeps back to the round wall.
  const cove = sheet(24, 6, (u, v) => {
    const x = PLATE * (1 - 2 * u);
    const s = v * v * (3 - 2 * v);
    return [x, LINTEL + (COVE - LINTEL) * v, (R - 0.27) * (1 - s) + Math.sqrt(R * R - x * x) * s];
  }, (u, v) => [PLATE * (2 * u - 1), LINTEL + (COVE - LINTEL) * v]);
  const swept = new THREE.Mesh(lit(cove, (x, y) => [Math.asin(x / R), y]), mats.plaster);
  swept.position.set(CX, LEVEL, CZ);
  room.add(swept);
  // The arch: a round bronze moulding and a thinner one outside it, and the rail run on up to it.
  const trim = crew(room);
  const w = ZERO.door / 2;
  const round = (grow) => [[-w - grow, 0], [-w - grow, 0.9], [-w - grow, ARCH.tall - w], ...Array.from({ length: 15 }, (_, k) => { const a = Math.PI - ((k + 1) / 16) * Math.PI; return [(w + grow) * Math.cos(a), ARCH.tall - w + (w + grow) * Math.sin(a)]; }), [w + grow, ARCH.tall - w], [w + grow, 0.9], [w + grow, 0]].map(([p, q]) => [CX + p, LEVEL + q, z]);
  trim.put(mats.bronze, bar(round(0.045), 0.055, 84, 10));
  trim.put(mats.bronze, bar(round(0.13), 0.018, 84, 6));
  for (const s of [-1, 1]) trim.put(mats.bronze, bar([[CX + s * (w + 0.12), LEVEL + 0.915, z], [CX + s * (PLATE + 0.04), LEVEL + 0.915, z]], 0.028, 1, 6));
  trim.done();
  const { sheet: pale, lens: light, copper } = copperDoor();
  const seal = new THREE.TorusGeometry(0.24, 0.035, 6, 28, Math.PI);
  const leaves = [];
  for (const k of [-1, 1]) {
    const half = hole.filter(([p]) => p * k >= -0.001);
    if (k < 0) half.push([0, 0]);
    else half.unshift([0, 0]);
    const leaf = new THREE.Group();
    leaf.matrixAutoUpdate = false;
    leaf.userData.base = standing([CX, LEVEL, z + 0.1], look);
    leaf.userData.k = k;
    leaf.add(new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(half.map(([p, q]) => new THREE.Vector2(p, q))), { depth: 0.04, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.02), pale));
    for (const side of [1, -1]) {
      // Each half of the seal on its own leaf, front and back: the back's is turned to face the
      // corridor, so it is drawn from the other side of its middle.
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20, (k < 0) === (side > 0) ? Math.PI / 2 : -Math.PI / 2, Math.PI), light);
      disc.position.set(0, 1.35, side * 0.025);
      if (side < 0) disc.rotation.y = Math.PI;
      leaf.add(disc);
      const rim = new THREE.Mesh(seal, copper);
      rim.position.set(0, 1.35, side * 0.03);
      rim.rotation.z = k < 0 ? Math.PI / 2 : -Math.PI / 2;
      leaf.add(rim);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.5, 0.08), copper);   // the bar, standing proud
      edge.position.set(k * 0.015, 1.25, 0);
      leaf.add(edge);
    }
    room.add(leaf);
    leaves.push(leaf);
  }
  return leaves;
}

function slide(leaves, open) {
  const ease = open * open * (3 - 2 * open);
  for (const leaf of leaves) {
    leaf.matrix.copy(leaf.userData.base).multiply(new THREE.Matrix4().makeTranslation(leaf.userData.k * ease * (ZERO.door / 2 + 0.02), 0, 0));
    leaf.matrixWorldNeedsUpdate = true;
  }
}

///////////////
// The bed
///////////////

// A group standing at "where" on the floor, looking along "facing" (0 toward -z).
function stand(room, where, facing) {
  const group = new THREE.Group();
  group.position.set(where[0], LEVEL, where[2]);
  group.rotation.y = facing;
  room.add(group);
  return group;
}

// A ring, or "arc" of one, its texture coordinates in metres round it and across.
function torus(r, thick, sides, around, arc = TAU) {
  const geometry = new THREE.TorusGeometry(r, thick, sides, around, arc);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i) * Math.max(0.1, TAU * thick), uv.getX(i) * arc * r);
  return geometry;
}

// A bed post, turned: a foot, a vase, ringed necks, a long reeded shaft and a ringed capital.
const POST = [
  [0.001, 0], [0.09, 0], [0.094, 0.012], [0.094, 0.055], [0.08, 0.07], ...bead(0.076, 0.075, 0.03), [0.06, 0.12], [0.063, 0.17], [0.08, 0.27], [0.09, 0.36], [0.088, 0.44], [0.07, 0.51], [0.058, 0.54],
  ...bead(0.058, 0.55, 0.034), ...bead(0.056, 0.59, 0.02), [0.058, 0.63], [0.07, 0.65], [0.07, 0.663], [0.062, 0.67], [0.064, 0.7], [0.062, 0.95], [0.059, 1.25], [0.056, 1.55], [0.054, 1.77], [0.062, 1.785], [0.062, 1.795],
  ...bead(0.055, 1.8, 0.022), ...bead(0.055, 1.83, 0.045), ...bead(0.055, 1.885, 0.022), [0.05, 1.92], [0.052, 1.95], [0.066, 2.0], [0.07, 2.03], [0.076, 2.035], [0.076, 2.08],
];

// The four-poster, its foot toward local -z and its side to the room at local +x: turned walnut posts
// with ball finials under a rail with a moulded cornice and a frieze of gilded rings; curtains in deep
// folds tied back to the posts; and on it linen, a turned-down sheet, a blanket, a quilted coverlet and a
// fringed throw, with pillows and cushions at its carved head.
function bed(room, mats) {
  const { at: where, facing } = anchors.bed;
  const group = stand(room, where, facing);
  const pile = crew(group);
  const [half, long] = [0.835, 1.05];
  const [px, pz] = [0.81, 1.11];
  const top = 0.64;
  // The frame: rails with a moulding along their tops, panelled sides, and slats' shadow under it.
  for (const k of [-1, 1]) {
    pile.put(mats.walnut, block(0.05, 0.2, 2 * pz - 0.12, 0.008, k), [k * (px - 0.01), 0.31, 0]);
    pile.put(mats.walnut, moulding([[0, 0], [0.018, 0.005], [0.022, 0.016], [0.012, 0.026], [0.016, 0.034], [0, 0.04]], 2 * pz - 0.14), [k * (px + 0.015), 0.375, 0], [0, (k * Math.PI) / 2, 0]);
    pile.put(mats.walnut, moulding([[0, 0], [0.016, 0.006], [0.016, 0.018], [0, 0.026]], 2 * pz - 0.14), [k * (px + 0.015), 0.215, 0], [0, (k * Math.PI) / 2, 0]);
    pile.put(mats.walnut, block(2 * px - 0.12, 0.2, 0.05, 0.008, k + 3), [0, 0.31, k * (pz - 0.01)]);
    pile.put(mats.walnut, moulding([[0, 0], [0.018, 0.005], [0.022, 0.016], [0.012, 0.026], [0.016, 0.034], [0, 0.04]], 2 * px - 0.14), [0, 0.375, k * (pz + 0.015)], [0, k > 0 ? 0 : Math.PI, 0]);
  }
  // The posts, their square heads with a rosette on each outer face, a cap and a ball.
  const near = turned(POST, LOW ? 12 : 22, [0.67, 1.78, 11, 0.26]);
  const far = turned(POST, 12);
  const ball = new THREE.SphereGeometry(0.066, 18, 12);
  for (const [i, j] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    const [x, z] = [i * px, j * pz];
    pile.put(mats.walnut, i > 0 || j < 0 ? near : far, [x, 0, z]);
    pile.put(mats.walnut, block(0.165, 0.27, 0.165, 0.008, i + j * 2), [x, 2.205, z]);
    pile.put(mats.walnut, block(0.2, 0.026, 0.2, 0.008, i), [x, 2.353, z]);
    pile.put(mats.walnut, block(0.175, 0.02, 0.175, 0.006, i), [x, 2.375, z]);
    pile.put(mats.walnut, turned([[0.05, 0], [0.052, 0.01], [0.03, 0.02], [0.026, 0.035], [0.04, 0.045]], 14), [x, 2.385, z]);
    pile.put(mats.walnut, ball, [x, 2.484, z]);
    for (const [dx, dz, turn] of [[i, 0, (i * Math.PI) / 2], [0, j, j > 0 ? 0 : Math.PI]]) {
      const face = [x + dx * 0.084, 2.21, z + dz * 0.084];
      pile.put(mats.gilt, torus(0.05, 0.006, 5, 20), face, [0, turn, 0]);
      pile.put(mats.gilt, torus(0.026, 0.005, 4, 14), face, [0, turn, 0]);
      pile.put(mats.gilt, new THREE.SphereGeometry(0.011, 8, 6), face);
    }
  }
  // The rails between them: board, bead, frieze and cornice.
  const cornice = [[0.028, 0], [0.034, 0.003], [0.04, 0.012], [0.04, 0.02], [0.052, 0.026], [0.07, 0.04], [0.08, 0.055], [0.088, 0.058], [0.088, 0.074], [0.02, 0.078]];
  const foot = [[0.02, -0.004], [0.046, 0], [0.052, 0.01], [0.046, 0.02], [0.036, 0.024], [0.036, 0.034], [0.028, 0.038]];
  const run = (span, place, turn, rich) => {
    const l = span - 0.16;
    pile.put(mats.walnut, block(l, 0.2, 0.056, 0.004, span + turn), place(0, 2.2, 0), [0, turn, 0]);
    pile.put(mats.walnut, moulding(cornice, l), place(0, 2.285, 0), [0, turn, 0]);
    pile.put(mats.walnut, moulding(foot, l), place(0, 2.098, 0), [0, turn, 0]);
    pile.put(mats.gilt, block(l, 0.006, 0.006, 0.002), place(0, 2.146, 0.031), [0, turn, 0]);
    pile.put(mats.gilt, block(l, 0.006, 0.006, 0.002), place(0, 2.272, 0.031), [0, turn, 0]);
    // The frieze: rings of the ship's script, linked, in gilt over the dark wood.
    const n = Math.round(l / 0.142);
    for (let k = 0; k < n; k += 1) {
      const x = ((k + 0.5) / n - 0.5) * l;
      const big = k % 2 === 0;
      const at0 = (dx, dy) => place(x + dx, 2.209 + dy, 0.029);
      pile.put(mats.gilt, torus(big ? 0.05 : 0.036, 0.0052, 4, rich ? 18 : 12), at0(0, 0), [0, turn, 0]);
      if (!rich) continue;
      const a = hash(k * 3.7) * TAU;
      pile.put(mats.gilt, torus(big ? 0.024 : 0.018, 0.004, 3, 12), at0(Math.cos(a) * 0.018, Math.sin(a) * 0.014), [0, turn, 0]);
      pile.put(mats.gilt, new THREE.SphereGeometry(big ? 0.009 : 0.007, 8, 5), at0(Math.cos(a + 2.4) * 0.03, Math.sin(a + 2.4) * 0.024));
      // A curling stem from this ring to the next.
      if (k < n - 1) {
        const s = k % 4 < 2 ? 1 : -1;
        pile.put(mats.gilt, bar([[0.02, 0.03 * s, 0], [0.05, 0.046 * s, 0.002], [0.071, 0, 0.004], [0.095, -0.046 * s, 0.002], [0.125, -0.028 * s, 0]], 0.0038, 9, 3), at0(0, 0), [0, turn, 0]);
      }
    }
  };
  run(2 * pz, (x, y, z) => [px + z, y, -x], Math.PI / 2, !LOW);
  run(2 * px, (x, y, z) => [-x, y, -pz - z], Math.PI, !LOW);
  run(2 * pz, (x, y, z) => [-px - z, y, x], -Math.PI / 2, false);
  run(2 * px, (x, y, z) => [x, y, pz + z], 0, false);
  // The canopy's cloth, gathered to a rose at its middle, sagging a little between the rails.
  pile.put(mats.drape, sheet(72, 4, (u, v) => {
    const a = u * TAU;
    const edge = 1 / Math.max(Math.abs(Math.cos(a)) / (px - 0.02), Math.abs(Math.sin(a)) / (pz - 0.02));
    const r = 0.02 + edge * v;
    return [Math.cos(a) * r, 2.2 + 0.05 * (1 - v) - 0.04 * Math.sin(v * Math.PI) + 0.018 * Math.cos(u * TAU * 24) * (1 - v * 0.4), Math.sin(a) * r];
  }, (u, v) => [u * 4, v * 0.5]));
  pile.put(mats.gilt, turned([[0.001, -0.03], [0.02, -0.024], [0.045, 0], [0.05, 0.02]], 14), [0, 2.2, 0]);
  // The curtains: each long side's drawn to its two posts, and one at the foot from each.
  const [fine, plain] = LOW ? [[28, 16], [20, 12]] : [[92, 30], [52, 20]];
  const hung = [
    [1, -1, 'long', 0.66, 5, 1, fine], [1, 1, 'long', 0.6, 5, 2, fine], [1, -1, 'foot', 0.42, 4, 3, fine],
    [-1, -1, 'long', 0.6, 5, 4, plain], [-1, 1, 'long', 0.56, 5, 5, plain], [-1, -1, 'foot', 0.42, 4, 6, plain],
  ];
  for (const [i, j, side, reach, pleats, seed, [cols, rows]] of hung) {
    // The cloth's own frame: along the rail from the post, and out of the bed.
    const along = side === 'long' ? [0, 0, -j] : [-i, 0, 0];
    const out = side === 'long' ? [i, 0, 0] : [0, 0, j];
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...along), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...out));
    m.setPosition(i * px, 0, j * pz);
    const cloth = curtain({ reach, pleats, seed, cols, rows });
    // Half of them mirror the other half: their faces are turned to match.
    if (m.determinant() < 0) { const index = cloth.index.array; for (let n = 0; n < index.length; n += 3) [index[n + 1], index[n + 2]] = [index[n + 2], index[n + 1]]; }
    pile.lay(mats.drape, cloth, m);
  }
  for (const [i, j] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    // The rope, twice round the post and its curtains, knotted outside, two tassels hung from the knot.
    const c = [i * (px - (j < 0 ? 0.035 : 0)), j * (pz - 0.04)];
    const [rx, rz] = [j < 0 ? 0.13 : 0.1, 0.135];
    for (const [dy, tip] of [[1.0, 0.02], [1.045, -0.015]]) {
      const loop = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * TAU; return [c[0] + Math.sin(a) * rx, dy + tip * Math.sin(a + 1), c[1] + Math.cos(a) * rz]; });
      pile.put(mats.rope, bar(loop, 0.0165, LOW ? 24 : 44, LOW ? 5 : 7, { closed: true, strands: 3, twist: 7 }));
    }
    if (i < 0 && j > 0) continue;
    const knot = [c[0] + i * (rx + 0.012), 1.02, c[1] - j * 0.07];
    pile.put(mats.rope, new THREE.SphereGeometry(0.03, 12, 8), knot, [0, 0, 0], [0.8, 1.1, 1.1]);
    pile.put(mats.rope, bar([[0, 0.02, -0.03], [0.02, 0.03, 0], [0.012, 0, 0.03], [0.02, -0.03, 0], [0, 0, -0.03]].map(([x, y, z]) => [x * i, y, z]), 0.013, 20, 7, { strands: 3, twist: 7 }), knot);
    for (const [dz, l] of [[-0.025, 0.15], [0.03, 0.2]]) {
      const hang = [knot[0] + i * 0.006, knot[1] - l, knot[2] + dz];
      pile.put(mats.rope, bar([[knot[0], knot[1], knot[2]], [hang[0] + i * 0.012, knot[1] - l * 0.5, knot[2] + dz * 0.8], hang], 0.009, 14, 6, { strands: 3, twist: 9 }));
      pile.put(mats.tassel, turned([[0.02, -0.052], [0.022, -0.048], [0.022, -0.04], [0.017, -0.036], [0.018, -0.03], [0.028, -0.016], [0.026, 0], [0.012, 0.018], [0.001, 0.02]], 14), hang);
      pile.put(mats.tassel, turned([[0.03, -0.165], [0.036, -0.158], [0.035, -0.12], [0.031, -0.08], [0.02, -0.052]], LOW ? 12 : 30, [-0.17, -0.056, LOW ? 6 : 15, 0.42]), hang);
    }
  }
  // The bedding, from the mattress up.
  const n = LOW ? 0.5 : 1;
  const c = (how) => cover({ half, long, top, ...how, cols: Math.round((how.cols ?? 60) * n), rows: Math.round((how.rows ?? 30) * n) });
  pile.put(mats.linen, c({ half: 0.76, top: 0.6, z0: -1.02, z1: 1.04, drop: 0.24, wave: 0.03, folds: 17, seed: 2, cols: 40, rows: 18, dome: 0.03 }));
  pile.put(mats.quilt, c({ z0: -long, z1: 0.02, drop: 0.31, foot: 0.31, lift: 0.012, wave: 0.055, folds: 13, seed: 1, tile: 1.05, cols: 60, rows: 34 }));
  // Blanket and turned-down sheet, each corded at its hem with a row of stitching inside it.
  for (const [cloth, how] of [[mats.blanket, { z0: -0.07, z1: 0.24, drop: 0.36, lift: 0.024, wave: 0.075, folds: 17, seed: 4, skew: 0.02 }], [mats.linen, { z0: 0.17, z1: 0.46, drop: 0.35, lift: 0.036, wave: 0.085, folds: 15, seed: 7, skew: -0.03 }]]) {
    const laid = c({ ...how, cols: 72, rows: 14 });
    pile.put(cloth, laid);
    const [across, down] = [Math.round(72 * n), Math.round(14 * n)];
    const p = laid.attributes.position;
    const point = (col, row, up) => { const i = row * (across + 1) + col; return [p.getX(i), p.getY(i) + up, p.getZ(i)]; };
    for (const [row, thick] of [[0, 0.005], [1, 0.0022]]) pile.put(row ? mats.fringe : cloth, bar(Array.from({ length: across + 1 }, (_, k) => point(k, row, row ? 0.003 : 0)), thick, across, 5));
    for (const col of [0, across]) pile.put(cloth, bar(Array.from({ length: down + 1 }, (_, k) => point(col, k, 0)), 0.005, down, 5));
  }
  const throwOver = c({ z0: -0.84, z1: -0.36, drop: 0.3, lift: 0.028, wave: 0.05, folds: 15, seed: 9, rows: 16, band: true, tile: 1, skew: 0.03 });
  pile.put(mats.throw, throwOver);
  const hem = throwOver.attributes.position;
  const cols = Math.round(60 * n);
  for (const col of [0, cols]) {
    const corner = (row) => { const i = row * (cols + 1) + col; return [hem.getX(i), hem.getY(i) + 0.004, hem.getZ(i)]; };
    const rows = Math.round(16 * n);
    for (let r = 0; r < rows; r += 1) pile.put(mats.tassel, fringe(corner(r), corner(r + 1), 0.075, 4, r + col));
    pile.put(mats.rope, bar(Array.from({ length: rows + 1 }, (_, r) => corner(r)), 0.006, 30, 5, { strands: 2, twist: 20 }));
  }
  // The pillows against the head, the cushions before them, and a round one pleated to a button.
  for (const [x, y, z, tilt, turn, roll, size, mat, seed] of [
    [-0.35, 0.86, 0.86, 0.42, 0.05, 0.03, [0.68, 0.46, 0.24], mats.linen, 1], [0.36, 0.86, 0.86, 0.42, -0.06, -0.04, [0.68, 0.46, 0.24], mats.linen, 2],
    [-0.28, 0.85, 0.66, 0.6, 0.16, 0.05, [0.52, 0.42, 0.2], mats.brocade, 3], [0.38, 0.84, 0.62, 0.62, -0.24, -0.06, [0.54, 0.42, 0.21], mats.brocade, 4], [0.05, 0.88, 0.76, 0.5, 0.05, 0.02, [0.52, 0.42, 0.19], mats.tawny, 5],
  ]) {
    pile.put(mat, plump(...size, LOW ? 8 : 16, seed), [x, y, z], [tilt, turn, roll]);
  }
  const round = sheet(LOW ? 20 : 48, 9, (u, v) => {
    const a = u * TAU;
    const t = v * Math.PI;
    const r = 0.165 * Math.sin(t) ** 0.7;
    const pleat = 1 - 0.16 * Math.sin(t) ** 0.5 * (0.5 + 0.5 * Math.cos(a * 12)) * (1 - 0.5 * Math.sin(t));
    const dent = 0.045 * Math.exp(-((r / 0.05) ** 2));
    return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(t) < 0 ? -(0.062 * Math.abs(Math.cos(t)) ** 0.6 * pleat - dent) : 0.062 * Math.cos(t) ** 0.6 * pleat - dent];
  }, (u, v) => [u * 2, v], true);
  { const index = round.index.array; for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]; round.computeVertexNormals(); }
  pile.put(mats.plum, round, [0.14, 0.83, 0.47], [0.62, -0.1, 0]);
  pile.put(mats.tassel, new THREE.SphereGeometry(0.016, 8, 6), [0.14, 0.845, 0.452]);
  // The head: a tall round-topped board of upright planks in a heavy moulding, its round window onto
  // the lilac light set in rings.
  const board = new THREE.Shape();
  const wide = 0.8;
  board.moveTo(-wide, 0);
  board.lineTo(wide, 0);
  board.lineTo(wide, 1.05);
  board.absarc(0, 1.05, wide, 0, Math.PI, false);
  board.lineTo(-wide, 0);
  board.holes.push(new THREE.Path().absarc(0, 1.08, 0.38, 0, TAU, true));
  const back = long + 0.03;
  pile.put(mats.walnut, new THREE.ExtrudeGeometry(board, { depth: 0.05, bevelEnabled: false, curveSegments: LOW ? 12 : 24 }), [0, 0.2, back]);
  const arch = Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * Math.PI; return [Math.cos(a) * (wide - 0.02), 1.25 + Math.sin(a) * (wide - 0.02), back]; });
  pile.put(mats.walnut, bar([[wide - 0.02, 0.5, back], [wide - 0.02, 0.9, back], ...arch, [-wide + 0.02, 0.9, back], [-wide + 0.02, 0.5, back]], 0.036, 44, 8));
  pile.put(mats.walnut, torus(wide - 0.1, 0.012, 5, 30, Math.PI), [0, 1.25, back - 0.002]);
  pile.put(mats.walnut, torus(0.415, 0.034, 8, 40), [0, 1.28, back - 0.004]);
  pile.put(mats.gilt, torus(0.382, 0.009, 6, 40), [0, 1.28, back - 0.02]);
  pile.put(mats.lilac, new THREE.CircleGeometry(0.385, 36).rotateY(Math.PI), [0, 1.28, back + 0.01]);
  pile.done();
  // One round rug under it, thick enough to have an edge.
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2).scale(1.62, 1, 1.98), mats.rug);
  rug.position.set(0, 0.014, -0.16);
  group.add(rug);
  const edge = new THREE.Mesh(torus(1, 0.006, 6, 72).rotateX(Math.PI / 2).scale(1.62, 1.4, 1.98), mats.plum);
  edge.position.set(0, 0.007, -0.16);
  group.add(edge);
}

// The trunk at the bed's foot: dark scuffed hide bound in brass, two hasps on its long side and a
// handle on its end, a few books with a small brass dial on its lid, and a fringed shawl thrown over.
function trunk(room, mats) {
  const { at: [x, z], half: [hx, hz], turn } = BEDROOM.trunk;
  const group = stand(room, [x, 0, z], turn);
  const pile = crew(group);
  const tall = 0.5;
  const lid = 0.36;
  pile.put(mats.hide, block(hx * 2, lid - 0.004, hz * 2, 0.012), [0, 0.012 + lid / 2, 0]);
  pile.put(mats.hide, block(hx * 2 + 0.008, tall - lid, hz * 2 + 0.008, 0.02, 4), [0, lid + 0.014 + (tall - lid) / 2, 0]);
  // Straps of brass-edged leather round it, and its bound edges.
  for (const dz of [-hz * 0.5, hz * 0.42]) {
    pile.put(mats.strap, block(hx * 2 + 0.026, tall + 0.006, 0.05, 0.006), [0, 0.012 + tall / 2, dz]);
    for (let k = 0; k < 7; k += 1) pile.put(mats.oldBrass, new THREE.SphereGeometry(0.007, 6, 4), [hx + 0.013, 0.06 + k * 0.068, dz]);
  }
  for (const sx of [-1, 1]) {
    for (const y of [0.026, lid - 0.004, lid + 0.03, tall + 0.002]) pile.put(mats.oldBrass, block(0.016, 0.02, hz * 2 + 0.016, 0.005), [sx * (hx + 0.002), y, 0]);
    for (const sz of [-1, 1]) pile.put(mats.oldBrass, block(0.022, tall, 0.022, 0.006), [sx * (hx - 0.003), 0.012 + tall / 2, sz * (hz - 0.003)]);
  }
  for (const sz of [-1, 1]) for (const y of [0.026, lid - 0.004, lid + 0.03, tall + 0.002]) pile.put(mats.oldBrass, block(hx * 2, 0.02, 0.016, 0.005), [0, y, sz * (hz + 0.002)]);
  // Brass caps on all its corners, each with its nails.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0.045, tall - 0.02]) {
    pile.put(mats.oldBrass, block(0.092, 0.092, 0.092, 0.034, 3), [sx * (hx - 0.033), y, sz * (hz - 0.033)]);
    for (const [dx, dz] of [[1, 0], [0, 1]]) for (const dy of [-0.024, 0.024]) pile.put(mats.oldBrass, new THREE.SphereGeometry(0.007, 6, 4), [sx * (hx - 0.03 + dx * 0.041 - dz * 0.012), y + dy, sz * (hz - 0.03 + dz * 0.041 - dx * 0.012)]);
  }
  for (const dz of [-0.35, -0.09]) {
    pile.put(mats.oldBrass, block(0.014, 0.13, 0.075, 0.005), [hx + 0.01, lid - 0.02, dz]);
    pile.put(mats.oldBrass, torus(0.026, 0.007, 6, 14).rotateY(Math.PI / 2), [hx + 0.024, lid - 0.05, dz]);
    pile.put(mats.oldBrass, block(0.02, 0.05, 0.034, 0.006), [hx + 0.018, lid + 0.03, dz]);
  }
  for (const s of [-1, 1]) {
    pile.put(mats.oldBrass, bar([[-0.075, 0.03, 0.012], [-0.075, 0, 0.026], [-0.05, -0.03, 0.036], [0, -0.038, 0.04], [0.05, -0.03, 0.036], [0.075, 0, 0.026], [0.075, 0.03, 0.012]].map(([a, b, c]) => [a, b, c * s]), 0.0085, 20, 7), [0, 0.26, s * hz]);
    for (const dx of [-0.075, 0.075]) pile.put(mats.oldBrass, block(0.034, 0.05, 0.014, 0.005), [dx, 0.285, s * (hz + 0.006)]);
  }
  // On the lid, the near end: books and a dial; over its long side, a shawl.
  const over = tall + 0.016;
  let y = over;
  for (const [t, w, l, turn, kind, tint] of [[0.05, 0.25, 0.33, 0.12, 1, 0.9], [0.045, 0.23, 0.3, -0.1, 6, 1], [0.05, 0.21, 0.28, 0.2, 3, 1.1]]) {
    lying(pile, mats, [0.0, y, 0.2], t, w + 0.06, l - 0.08, turn, kind, tint, 0.12);
    y += t;
  }
  pile.put(mats.brass, turned([[0.03, 0], [0.032, 0.006], [0.012, 0.014], [0.008, 0.026]], 12), [0, y, 0.2]);
  pile.put(mats.brass, torus(0.044, 0.006, 6, 28), [0, y + 0.07, 0.2], [0, 0.5, 0]);
  pile.put(mats.brass, torus(0.03, 0.0035, 5, 22), [0, y + 0.07, 0.2], [0, 0.5, 0]);
  for (let k = 0; k < 4; k += 1) pile.put(mats.brass, block(0.084, 0.0035, 0.004, 0.001), [0, y + 0.07, 0.2], [0, 0.5, (k / 4) * Math.PI, 'YXZ']);
  const path = [[-hx * 0.75, over + 0.006], [-0.05, over + 0.012], [hx - 0.05, over + 0.012], [hx + 0.012, over - 0.01], [hx + 0.03, over - 0.08], [hx + 0.032, over - 0.18], [hx + 0.036, over - 0.27]];
  pile.put(mats.shawl, thrown(path, 0.27, { cols: 30, rows: 34, wave: 0.02, folds: 3.6, seed: 2, from: 0.3 }), [0, 0.012, 0.15]);
  pile.put(mats.shawlThread, fringe([hx + 0.036, over - 0.265, 0.04], [hx + 0.036, over - 0.265, 0.25], 0.075, 26, 5));
  pile.done();
}

// A book lying flat at "place", its back toward local +x and "turn" of a turn round: t thick, l long, w wide.
function lying(pile, mats, place, t, l, w, turn, kind, tint = 1, out = Math.PI / 2) {
  const m = new THREE.Matrix4().makeRotationY(out + turn).multiply(new THREE.Matrix4().makeTranslation(l / 2, t / 2, w / 2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
  m.premultiply(new THREE.Matrix4().makeTranslation(...place));
  pile.lay(mats.books, book(t, l, w, kind), m, new THREE.Color(tint, tint, tint));
  // Its boards and leaves, which a standing book on a shelf does not show.
  const leaves = new THREE.Matrix4().makeRotationY(out + turn).premultiply(new THREE.Matrix4().makeTranslation(...place));
  pile.lay(mats.pages, block(l - 0.012, t - 0.008, w - 0.008, 0.002), leaves.clone().multiply(new THREE.Matrix4().makeTranslation(0, t / 2, -0.003)));
  for (const y of [0.0035, t - 0.0035]) pile.lay(mats.leathers[kind % mats.leathers.length], block(l, 0.007, w + 0.004, 0.003), leaves.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, 0)));
}

///////////////
// The desk and its chair
///////////////

const LEG = [[0.001, 0], [0.018, 0], [0.024, 0.012], [0.018, 0.03], [0.022, 0.05], [0.017, 0.07], [0.02, 0.2], [0.026, 0.33], ...bead(0.024, 0.34, 0.02), [0.022, 0.37], [0.032, 0.4], [0.034, 0.44], [0.026, 0.47], ...bead(0.026, 0.475, 0.018), [0.03, 0.5], [0.03, 0.53]];

// An armillary sphere on its turned foot, "r" its outer ring.
function armillary(pile, mats, [x, y, z], r, turn = 0.4) {
  pile.put(mats.brass, turned([[0.001, 0], [r * 0.62, 0], [r * 0.64, 0.008], [r * 0.5, 0.02], [r * 0.2, 0.03], [r * 0.12, 0.05], [r * 0.2, 0.065], [r * 0.1, 0.08], [r * 0.08, 0.1 + r * 0.2]], 18), [x, y, z]);
  const c = [x, y + 0.1 + r * 1.15, z];
  pile.put(mats.brass, torus(r, r * 0.055, 6, 36), c, [0, turn, 0]);
  pile.put(mats.brass, torus(r * 0.95, r * 0.045, 5, 34), c, [Math.PI / 2 - 0.4, 0.2, 0]);
  pile.put(mats.brass, torus(r * 0.88, r * 0.04, 5, 32), c, [0.25, turn + 1.35, 0]);
  pile.put(mats.brass, torus(r * 0.8, r * 0.035, 5, 30), c, [1.1, turn + 0.6, 0]);
  pile.put(mats.brass, bar([[0, -r, 0], [0, r, 0]], r * 0.025, 2, 5), c, [0.4, 0, 0.3]);
  pile.put(mats.brass, new THREE.SphereGeometry(r * 0.24, 14, 10), c);
}

// The writing desk under the round window: a leathered top on two pedestals of drawers with brass drop
// handles, on turned legs, a gallery along its back; and on it a great book lying open, an armillary, an
// ink pot with its quills, papers, a trailing plant and a brass lamp.
function desk(room, mats, stands) {
  const { at: [x, z], half: [hx, hz] } = BEDROOM.desk;
  const group = stand(room, [x, 0, z], 0);
  const pile = crew(group);
  const wood = mats.walnut;
  pile.put(wood, block(hx * 2, 0.022, hz * 2, 0.006, 1), [0, DESK - 0.011, 0]);
  pile.put(wood, block(hx * 2 - 0.024, 0.016, hz * 2 - 0.024, 0.006, 2), [0, DESK - 0.03, 0]);
  pile.put(mats.leather, block(hx * 2 - 0.26, 0.004, hz * 2 - 0.16, 0.001), [0, DESK + 0.001, 0.01]);
  pile.put(wood, block(hx * 2 - 0.05, 0.07, 0.016, 0.005, 3), [0, DESK + 0.035, -hz + 0.02]);
  for (const s of [-1, 1]) pile.put(wood, block(0.016, 0.05, 0.2, 0.005, 5), [s * (hx - 0.032), DESK + 0.024, -hz + 0.12]);
  const ped = 0.58;
  const drop = 0.27;
  const face = hz - 0.022;
  const handle = (cx, y) => {
    pile.put(mats.brass, turned([[0.024, 0], [0.02, 0.004], [0.001, 0.006]], 14).rotateX(Math.PI / 2), [cx, y, face + 0.014]);
    pile.put(mats.brass, torus(0.026, 0.0048, 6, 18), [cx, y - 0.018, face + 0.024]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.0085, 8, 6), [cx, y + 0.007, face + 0.022]);
  };
  const drawer = (cx, y, w, h, seed) => {
    pile.put(wood, block(w, h, 0.016, 0.006, seed), [cx, y, face + 0.006]);
    // Its beading, and the dark line of its gap.
    pile.put(mats.dark, block(w + 0.012, h + 0.012, 0.006, 0.001), [cx, y, face]);
    for (const [dx, dy, bw, bh] of [[0, h / 2 - 0.012, w - 0.03, 0.005], [0, -h / 2 + 0.012, w - 0.03, 0.005], [w / 2 - 0.012, 0, 0.005, h - 0.03], [-w / 2 + 0.012, 0, 0.005, h - 0.03]]) pile.put(wood, block(bw, bh, 0.008, 0.002, seed + 9), [cx + dx, y + dy, face + 0.015]);
    handle(cx, y + 0.004);
  };
  for (const side of [-1, 1]) {
    const cx = side * (hx - 0.03 - ped / 2);
    pile.put(wood, block(ped, drop, hz * 2 - 0.06, 0.006, side), [cx, DESK - 0.038 - drop / 2, -0.004]);
    drawer(cx, DESK - 0.1, ped - 0.09, 0.105, side * 3);
    drawer(cx, DESK - 0.225, ped - 0.09, 0.115, side * 5);
    pile.put(wood, block(ped + 0.012, 0.016, hz * 2 - 0.044, 0.006, 7), [cx, DESK - 0.04 - drop, -0.004]);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const lx = cx + dx * (ped / 2 - 0.028);
      pile.put(wood, turned(LEG, LOW ? 8 : 14).scale(1, (DESK - 0.046 - drop) / 0.53, 1), [lx, 0, dz * (hz - 0.05)]);
      if (dz > 0) pile.put(wood, block(0.034, drop, 0.02, 0.006, dx), [lx, DESK - 0.038 - drop / 2, face + 0.002]);
    }
  }
  const knee = 2 * (hx - 0.03 - ped);
  pile.put(wood, block(knee + 0.01, 0.11, hz * 2 - 0.09, 0.004, 11), [0, DESK - 0.093, -0.01]);
  drawer(0, DESK - 0.09, knee - 0.06, 0.075, 13);
  pile.put(wood, bar([[-knee / 2, DESK - 0.15 - 0.09, face], [-knee / 2 + 0.05, DESK - 0.165, face], [0, DESK - 0.155, face], [knee / 2 - 0.05, DESK - 0.165, face], [knee / 2, DESK - 0.15 - 0.09, face]], 0.011, 24, 6));
  // The book, lying open: its pages rise from the spine and fall to their edges.
  const [bw, bd] = [0.4, 0.42];
  // It leans on a low rest, its foot toward the chair, so its pages face whoever comes in.
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.62, 0.05, 0, 'YXZ')).setPosition(0.02, DESK + 0.02, 0.14);
  const leaned = (material, geometry, [x, y, z]) => pile.lay(material, geometry, lean.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z - bd / 2)));
  for (const s of [-1, 1]) {
    const leaf = sheet(14, 4, (u, v) => {
      const t = s < 0 ? 1 - u : u;
      return [s * bw * t, 0.012 + 0.05 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.86) ** 0.8 * (1 - 0.55 * t) + 0.012 * (1 - t), (0.5 - v) * bd];
    }, (u, v) => [s < 0 ? u * 0.5 : 0.5 + u * 0.5, v]);
    leaned(mats.script, leaf, [0, 0, 0]);
    leaned(mats.pages, block(bw - 0.006, 0.014, bd - 0.008, 0.004), [s * bw * 0.5, 0.009, 0]);
  }
  leaned(mats.leathers[0], block(bw * 2 + 0.03, 0.008, bd + 0.02, 0.003), [0, 0.002, 0]);
  leaned(wood, block(0.5, 0.016, 0.3, 0.006), [0, -0.012, 0]);
  leaned(wood, block(0.56, 0.03, 0.02, 0.006), [0, 0.004, bd / 2 + 0.012]);
  for (const s of [-1, 1]) pile.put(wood, block(0.02, 0.2, 0.02, 0.005), [0.02 + s * 0.2, DESK + 0.1, -0.12]);
  armillary(pile, mats, [-0.64, DESK + 0.003, -0.03], 0.11);
  // Ink, quills and a few papers.
  pile.put(mats.pot, turned([[0.001, 0], [0.034, 0], [0.042, 0.02], [0.04, 0.05], [0.022, 0.065], [0.026, 0.078], [0.018, 0.078]], 16), [0.52, DESK, 0.02]);
  for (const [a, k] of [[0.35, 0], [-0.2, 1], [0.75, 2]]) {
    pile.put(mats.quill, sheet(2, 10, (u, v) => [(u - 0.5) * 0.034 * Math.sin(Math.min(1, v * 1.15 + 0.05) * Math.PI) ** 0.6 * (v > 0.25 ? 1 : 0.12), v * 0.24, 0.03 * v * v], (u, v) => [u, v]), [0.52, DESK + 0.05, 0.02], [0, k * 2.1, -a * 0.6]);
  }
  for (const [px, pz, turn] of [[0.42, 0.16, 0.3], [0.66, 0.17, -0.2], [-0.42, 0.18, -0.25]]) pile.put(mats.script, new THREE.PlaneGeometry(0.15, 0.2).rotateX(-Math.PI / 2), [px, DESK + 0.0045 + 0.001 * px, pz], [0, turn, 0]);
  pile.put(mats.pot, turned([[0.001, 0], [0.022, 0], [0.028, 0.02], [0.026, 0.045], [0.014, 0.055], [0.017, 0.064]], 14), [-0.68, DESK, 0.04]);
  // The plant at its left end, falling past the desk's side.
  const plant = [-hx + 0.17, DESK, 0.02];
  pile.put(mats.pot, turned([[0.001, 0], [0.075, 0], [0.095, 0.03], [0.108, 0.13], [0.118, 0.135], [0.118, 0.165], [0.1, 0.165], [0.096, 0.14]], 20), plant);
  trailing(pile, mats.green, [plant[0], plant[1] + 0.15, plant[2]], { heap: LOW ? 50 : 420, spread: 0.23, tall: 0.3, size: LOW ? 0.085 : 0.06, seed: 3, falls: [[-1.5, 0.62, 0.2], [-1.1, 0.75, 0.2], [-0.6, 0.55, 0.23], [-1.9, 0.5, 0.2], [0.1, 0.3, 0.19], [-0.85, 0.66, 0.24], [-0.25, 0.42, 0.21]] });
  pile.done();
  // The lamp: a turned brass one, until the modelled one is read (furnish()).
  const lamp = stand(group, [0, 0, 0], 0);
  lamp.position.set(DESKLAMP[0] - x, DESK, DESKLAMP[2] - z);
  const made = crew(lamp);
  made.put(mats.brass, turned([[0.001, 0], [0.08, 0], [0.08, 0.012], [0.03, 0.025], [0.014, 0.05], [0.01, 0.3]], 16));
  made.put(mats.greenGlass, new THREE.SphereGeometry(0.13, 20, 8, 0, TAU, 0, Math.PI / 2), [0, 0.3, 0]);
  made.done();
  stands.lamp = lamp;
  glow(room, '#FFD48A', 0.42, DESKLAMP[0], DESKLAMP[1] - 0.06, DESKLAMP[2], 0.5);
  // The chair: a round leather seat in a bent hoop on splayed tapering legs, its back one long loop with
  // a pierced splat.
  const { at: [sx, sz] } = BEDROOM.seat;
  const chair = stand(room, [sx, LEVEL, sz], 0.28);
  const seat = crew(chair);
  const g = 1.08;
  seat.put(wood, torus(0.205, 0.021, 8, 32).rotateX(Math.PI / 2).scale(1, 1.3, 1), [0, 0.45, 0]);
  seat.put(mats.oxblood, turned([[0.2, 0], [0.206, 0.012], [0.2, 0.032], [0.16, 0.052], [0.08, 0.062], [0.001, 0.064]], 28), [0, 0.456, 0]);
  for (let k = 0; k < 26; k += 1) seat.put(mats.brass, new THREE.SphereGeometry(0.0055, 6, 4), [Math.sin((k / 26) * TAU) * 0.207, 0.472, Math.cos((k / 26) * TAU) * 0.207]);
  for (const a of [Math.PI - 0.72, Math.PI + 0.72]) seat.put(wood, bar([[Math.sin(a) * 0.17, 0.44, Math.cos(a) * 0.17], [Math.sin(a) * 0.185, 0.24, Math.cos(a) * 0.185], [Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24]], (t) => 0.019 - 0.007 * t, 12, 8));
  const loop = [[-0.21, 0, 0.27], [-0.178, 0.24, 0.2], [-0.158, 0.45, 0.17], [-0.175, 0.62, 0.195], [-0.178, 0.8, 0.225], [-0.12, 0.925, 0.247], [0, 0.965, 0.253], [0.12, 0.925, 0.247], [0.178, 0.8, 0.225], [0.175, 0.62, 0.195], [0.158, 0.45, 0.17], [0.178, 0.24, 0.2], [0.21, 0, 0.27]];
  seat.put(wood, bar(loop, (t) => 0.0135 + 0.0035 * Math.sin(t * Math.PI), LOW ? 24 : 60, 8));
  seat.put(wood, torus(0.198, 0.0095, 6, 28).rotateX(Math.PI / 2), [0, 0.2, 0]);
  for (const s of [-1, 1]) {
    seat.put(wood, bar([[s * 0.016, 0.47, 0.178], [s * 0.03, 0.56, 0.187], [s * 0.074, 0.68, 0.204], [s * 0.05, 0.8, 0.223], [s * 0.018, 0.86, 0.236], [s * 0.05, 0.945, 0.25]], 0.0085, 22, 6));
    seat.put(wood, bar([[s * 0.05, 0.62, 0.195], [s * -0.012, 0.72, 0.21], [s * 0.05, 0.82, 0.227]], 0.0062, 14, 5));
  }
  seat.put(wood, torus(0.034, 0.0075, 6, 18), [0, 0.71, 0.208], [0.15, 0, 0]);
  seat.done();
  chair.scale.set(g, 1.04, g);
}

///////////////
// The bookcase
///////////////

// A globe on a low stand, "r" its radius: worked leather in gilt lines.
function globe(pile, mats, [x, y, z], r) {
  pile.put(mats.brass, turned([[0.001, 0], [r * 0.7, 0], [r * 0.72, 0.01], [r * 0.4, 0.022], [r * 0.3, 0.04]], 18), [x, y, z]);
  pile.put(mats.tawny, new THREE.SphereGeometry(r, 26, 18), [x, y + 0.035 + r, z]);
  for (const turn of [[0, 0, 0], [Math.PI / 2, 0, 0], [0.9, 0.6, 0], [0, Math.PI / 2, 0]]) pile.put(mats.gilt, torus(r * 1.005, r * 0.02, 4, 30), [x, y + 0.035 + r, z], turn);
}

// The brass instrument of seven arms: a globe on a stem in a ring, curved arms out to either side,
// each with its little ball.
function instrument(pile, mats, [x, y, z]) {
  pile.put(mats.brass, turned([[0.001, 0], [0.075, 0], [0.078, 0.008], [0.05, 0.02], [0.02, 0.032], [0.012, 0.05], [0.02, 0.066], [0.01, 0.08], [0.01, 0.12]], 20), [x, y, z]);
  pile.put(mats.brass, new THREE.SphereGeometry(0.066, 22, 16), [x, y + 0.185, z]);
  pile.put(mats.brass, torus(0.094, 0.0045, 6, 32), [x, y + 0.185, z], [Math.PI / 2 - 0.25, 0, 0.12]);
  pile.put(mats.brass, turned([[0.012, 0], [0.006, 0.014], [0.012, 0.024], [0.001, 0.036]], 10), [x, y + 0.248, z]);
  for (const s of [-1, 1]) [0.11, 0.165, 0.22].forEach((l, k) => {
    const tip = [s * l, 0.2 + 0.012 * k, 0.03 - 0.02 * k];
    pile.put(mats.brass, bar([[0, 0.1, 0], [s * l * 0.45, 0.095 - 0.012 * k, tip[2] * 0.6], [s * l * 0.9, 0.13, tip[2]], tip], 0.0045, 14, 5), [x, y, z]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.0125, 10, 7), [x + tip[0], y + tip[1] + 0.012, z + tip[2]]);
  });
}

// A ginger jar of painted china with its lid, "tall" high.
function jar(pile, mats, place, tall) {
  const k = tall / 0.3;
  pile.put(mats.china, turned([[0.001, 0], [0.05, 0], [0.054, 0.012], [0.05, 0.024], [0.078, 0.08], [0.094, 0.14], [0.092, 0.185], [0.066, 0.22], [0.046, 0.232], [0.046, 0.246], [0.056, 0.25], [0.056, 0.262], [0.034, 0.276], [0.01, 0.284], [0.014, 0.294], [0.001, 0.302]].map(([r, y]) => [r * k, y * k]), 24), place);
}

// Half a stone broken open on its crystals.
function geode(pile, mats, [x, y, z], r) {
  pile.put(mats.rock, sheet(18, 9, (u, v) => {
    const [a, t] = [u * TAU, (0.5 + v * 0.5) * Math.PI];
    const k = r * (1 + 0.12 * Math.sin(a * 3 + t * 5) + 0.07 * Math.sin(a * 7));
    return [Math.sin(t) * Math.cos(a) * k, Math.sin(t) * Math.sin(a) * k, Math.cos(t) * k * 0.8];
  }, (u, v) => [u, v], true), [x, y + r * 0.92, z], [-0.25, 0, 0]);
  const spike = new THREE.ConeGeometry(0.16, 0.42, 5).translate(0, 0.2, 0);
  for (let k = 0; k < 34; k += 1) {
    const [a, d] = [hash(k * 3.1) * TAU, Math.sqrt(hash(k * 4.7)) * 0.86];
    pile.put(mats.crystal, spike, [x + Math.cos(a) * d * r * 0.92, y + r * 0.92 + Math.sin(a) * d * r * 0.92, z - 0.12 * r], [Math.PI / 2 - Math.sin(a) * 0.5, 0, Math.cos(a) * -0.5], [r, r * (0.5 + 0.8 * hash(k)), r]);
  }
}

// What stands on each bay's shelves, from the top down, left to right as the room sees them: 'n' books
// standing, "lean" the last of them leaning, a stack lying, or one of the curios.
const SHELVES = [
  [
    [['n', 6], ['lean', 1], ['gap', 0.03], ['stack', 5, 0.33], ['gap', 0.02], ['lean', 2, -1], ['n', 2]],
    [['n', 9], ['lean', 1], ['n', 4], ['gap', 0.04], ['lean', 1, -1], ['n', 5]],
    [['n', 2], ['lean', 1], ['armillary', 0.24], ['lean', 1, -1], ['n', 3], ['gap', 0.03], ['stack', 3, 0.28]],
    [['n', 11], ['lean', 1], ['n', 9]],
    [['n', 14], ['gap', 0.04], ['n', 8]],
  ],
  [
    [['n', 1], ['lean', 1], ['instrument', 0.5], ['lean', 1, -1], ['n', 4]],
    [['n', 4], ['stack', 4, 0.3, 'crystal'], ['gap', 0.02], ['n', 9]],
    [['n', 7], ['lean', 1], ['gap', 0.03], ['globe', 0.27], ['gap', 0.02], ['n', 3]],
    [['n', 8], ['stack', 3, 0.3], ['gap', 0.02], ['n', 6]],
    [['n', 10], ['lean', 1], ['n', 9]],
  ],
  [
    [['n', 6], ['lean', 1], ['gap', 0.12], ['jar', 0.24], ['gap', 0.03], ['n', 3]],
    [['n', 2], ['lean', 2], ['gap', 0.1], ['lean', 1, -1], ['n', 8]],
    [['n', 5], ['stack', 2, 0.29], ['gap', 0.05], ['stack', 2, 0.32, 'geode'], ['n', 1]],
    [['n', 7], ['stack', 4, 0.3], ['gap', 0.02], ['n', 7]],
    [['n', 9], ['gap', 0.05], ['n', 10]],
  ],
];

// The bookcase in three bays round the wall: a moulded plinth and cornice, pilasters between the bays,
// panelled ends, shelves with an eased edge and small carved brackets under them; books in worn leather
// and gilt, standing, leaning and in stacks, with brass and china among them; and trailing plants on top.
function bookcase(room, mats) {
  const pile = crew(room);
  const step = (BOOKCASE[1] - BOOKCASE[0]) / BAYS;
  const wide = 2 * CASE.front * Math.tan(step / 2);
  const deep = CASE.back - CASE.front;
  const wood = mats.shelfWood;
  const bracket = new THREE.Shape();
  bracket.moveTo(0, 0);
  bracket.lineTo(0.085, 0);
  bracket.quadraticCurveTo(0.07, -0.02, 0.045, -0.022);
  bracket.quadraticCurveTo(0.03, -0.024, 0.028, -0.045);
  bracket.quadraticCurveTo(0.024, -0.07, 0, -0.085);
  bracket.closePath();
  const corbel = new THREE.ExtrudeGeometry(bracket, { depth: 0.018, bevelEnabled: false, curveSegments: 4 });
  const corbelLeft = corbel.clone().scale(-1, 1, 1);
  { const p = corbelLeft.attributes; for (const name of ['position', 'normal', 'uv']) { const s = p[name].itemSize; const a = p[name].array; for (let i = 0; i < a.length; i += s * 3) for (let c = 0; c < s; c += 1) [a[i + s + c], a[i + 2 * s + c]] = [a[i + 2 * s + c], a[i + s + c]]; } }
  const tint = new THREE.Color();
  let count = 0;
  for (let b = 0; b < BAYS; b += 1) {
    // The bay's own frame: x to the right as the room sees it, z out into the room from its front.
    const a = BOOKCASE[1] - (b + 0.5) * step;
    const frame = new THREE.Matrix4().makeRotationY(a + Math.PI);
    frame.setPosition(...at(a, CASE.front, LEVEL));
    const own = new THREE.Object3D();
    const put = (material, geometry, place, turn = [0, 0, 0], size = [1, 1, 1], tone = null) => {
      own.position.set(...place);
      own.rotation.set(...turn);
      own.scale.set(...size);
      own.updateMatrix();
      pile.lay(material, geometry, frame.clone().multiply(own.matrix), tone);
    };
    const local = { put, lay: (material, geometry, m, tone) => pile.lay(material, geometry, frame.clone().multiply(m), tone) };
    const inner = wide - 0.1;
    put(mats.dark, new THREE.PlaneGeometry(wide + 0.1, CASE.tall), [0, CASE.tall / 2, -deep + 0.012]);
    // Plinth, frieze and cornice.
    put(wood, block(wide + 0.02, CASE.shelves[0] - 0.02, deep - 0.02, 0.006, b), [0, (CASE.shelves[0] - 0.02) / 2, -deep / 2 - 0.004]);
    put(wood, moulding([[0.03, 0], [0.03, 0.075], [0.024, 0.085], [0.012, 0.09], [0.01, 0.1], [0, 0.104]], wide + 0.02), [0, 0, 0]);
    put(wood, block(wide, 0.09, 0.03, 0.004, b + 4), [0, CASE.tall - 0.075, -0.016]);
    put(wood, block(wide + 0.02, 0.03, deep + 0.03, 0.004, b + 8), [0, CASE.tall - 0.015, -deep / 2 + 0.012]);
    put(wood, moulding([[0.0, 0], [0.012, 0.004], [0.014, 0.016], [0.03, 0.03], [0.05, 0.05], [0.056, 0.054], [0.056, 0.072], [0.064, 0.078], [0.064, 0.092], [-0.02, 0.096]], wide + 0.075), [0, CASE.tall - 0.062, 0]);
    // Shelves, a moulded lip to each, and the brackets under the one above.
    CASE.shelves.forEach((y, s) => {
      put(wood, block(wide - 0.02, CASE.shelf, deep - 0.03, 0.007, b * 7 + s), [0, y - CASE.shelf / 2, -deep / 2 - 0.008]);
      put(wood, bar([[-inner / 2, y - 0.014, 0.004], [inner / 2, y - 0.014, 0.004]], 0.009, 1, 8), [0, 0, 0]);
      const over = s < CASE.shelves.length - 1 ? CASE.shelves[s + 1] - CASE.shelf : CASE.tall - 0.12;
      put(wood, corbel, [-inner / 2 - 0.002, over, -0.03]);
      put(wood, corbelLeft, [inner / 2 + 0.002, over, -0.03]);
    });
    // The pilasters at its two sides, reeded, on a block and under one.
    for (const s of b === 0 ? [-1, 1] : [1]) {
      const x = s * (wide / 2);
      put(wood, block(0.1, CASE.tall - 0.16, 0.06, 0.006, s + b), [x, CASE.tall / 2 - 0.02, -0.012]);
      put(wood, block(0.05, CASE.tall - 0.1, deep - 0.06, 0.004, s + b + 5), [x, CASE.tall / 2, -deep / 2 - 0.02]);
      for (const dx of [-0.026, 0, 0.026]) put(wood, bar([[x + dx, 0.2, 0.018], [x + dx, CASE.tall - 0.2, 0.018]], 0.0095, 1, 6), [0, 0, 0]);
      put(wood, block(0.118, 0.13, 0.03, 0.007, s), [x, 0.066, 0.028]);
      put(wood, block(0.112, 0.075, 0.03, 0.007, s), [x, CASE.tall - 0.115, 0.014]);
      put(mats.gilt, torus(0.02, 0.004, 5, 16), [x, CASE.tall - 0.115, 0.03]);
    }
    // The panelled end of an outer bay.
    if (b !== 1) {
      const s = b === 0 ? -1 : 1;
      const x = s * (wide / 2 + 0.03);
      put(wood, block(0.03, CASE.tall - 0.02, deep, 0.005, s + 12), [x, CASE.tall / 2, -deep / 2]);
      for (const [y0, y1] of [[0.2, 0.78], [0.84, 1.42], [1.48, 2.2]]) {
        const [cy, h, w] = [(y0 + y1) / 2, y1 - y0, deep - 0.1];
        for (const [dz, dy, l, turn] of [[0, h / 2, w, 0], [0, -h / 2, w, Math.PI], [w / 2, 0, h, Math.PI / 2], [-w / 2, 0, h, -Math.PI / 2]]) {
          const strip = moulding([[0, -0.012], [0.01, -0.008], [0.012, 0], [0.006, 0.008], [0, 0.012]], l).rotateZ(turn);
          put(wood, strip, [x + s * 0.015, cy + dy, -deep / 2 + dz * -s], [0, (s * Math.PI) / 2, 0]);
        }
      }
      put(wood, moulding([[0.03, 0], [0.03, 0.075], [0.012, 0.09], [0, 0.104]], deep + 0.03), [x + s * 0.01, 0, -deep / 2], [0, (s * Math.PI) / 2, 0]);
      put(wood, moulding([[0.0, 0], [0.014, 0.016], [0.05, 0.05], [0.056, 0.072], [0.064, 0.092], [-0.02, 0.096]], deep + 0.07), [x + s * 0.004, CASE.tall - 0.062, -deep / 2], [0, (s * Math.PI) / 2, 0]);
    }
    // The books and the curios.
    SHELVES[b].forEach((row, s) => {
      const y = CASE.shelves[CASE.shelves.length - 1 - s];
      const tones = (k) => { const t = 0.56 + 0.44 * hash(k * 4.9); return tint.setRGB(t * (0.95 + 0.12 * hash(k * 2.2)), t, t * (0.92 + 0.12 * hash(k * 6.6))).clone(); };
      const size = (k) => [0.026 + 0.026 * hash(k * 1.7), (s === 0 ? 0.27 : 0.28) + 0.075 * hash(k * 2.3), 0.2 + 0.05 * hash(k * 3.9)];
      const kindOf = (k, set) => Math.floor(hash(set * 3.7 + b * 1.3 + s * 5.9) * SPINES + (hash(k * 9.7) > 0.72 ? 5 : 0)) % SPINES;
      // As wide as it all stands, so it is spread over the shelf with nothing left over at its end.
      const seeds = [];
      let need = 0;
      for (const [what, much, l] of row) {
        if (what === 'n' || what === 'lean') for (let i = 0; i < much; i += 1) { count += 1; seeds.push(count); need += size(count)[0] + 0.002 + (what === 'lean' ? 0.05 : 0); }
        else need += what === 'gap' ? much : what === 'stack' ? l : much;
      }
      const slack = inner - 0.03 - need;
      const fill = Math.max(0, Math.floor(slack / 0.041));
      let x = -inner / 2 + 0.015;
      let n = 0;
      const stood = (k, lean = 0) => {
        const [t, h, d] = size(k);
        const kind = kindOf(k, Math.floor(n / 4));
        const z = -0.035 - 0.03 * hash(k * 8.8);
        if (lean) {
          const tip = 0.16 + 0.1 * hash(k * 5.1);
          put(mats.books, book(t, h, d, kind), [x + 0.03 + t / 2, y + 0.004, z], [0, 0, lean * tip], [1, 1, 1], tones(k));
          x += t + 0.05;
        } else {
          put(mats.books, book(t, h, d, kind), [x + t / 2, y + 0.001, z], [0, (hash(k * 7.1) - 0.5) * 0.05, 0], [1, 1, 1], tones(k));
          x += t + 0.002;
        }
        n += 1;
      };
      row.forEach(([what, much, l, extra], place) => {
        if (what === 'gap') { x += much; return; }
        if (what === 'n' || what === 'lean') {
          for (let i = 0; i < much; i += 1) stood(seeds[n], what === 'lean' ? (l ?? 1) : 0);
          // The shelf's spare width goes to its first run of books.
          if (what === 'n' && place === row.findIndex(([w]) => w === 'n')) for (let i = 0; i < fill; i += 1) { count += 1; const keep = n; stood(count); n = keep; }
          return;
        }
        if (what === 'stack') {
          let up = y;
          for (let i = 0; i < much; i += 1) {
            const k = b * 100 + s * 10 + i + 3;
            const [t, bl, bw] = [0.036 + 0.018 * hash(k * 1.9), l - 0.04 - 0.03 * hash(k * 2.7), 0.21 + 0.02 * hash(k)];
            lying(local, mats, [x + l / 2 + (hash(k * 3.1) - 0.5) * 0.02, up, -0.16], t, bl, bw, (hash(k * 4.7) - 0.5) * 0.12, Math.floor(hash(k * 5.3) * SPINES), 0.8 + 0.4 * hash(k * 6.1), 0);
            up += t;
          }
          const on = [x + l / 2, up, -0.13];
          if (extra === 'geode') geode(local, mats, on, 0.085);
          if (extra === 'crystal') { put(mats.brass, torus(0.026, 0.006, 5, 16).rotateX(Math.PI / 2), [on[0], up + 0.006, on[2]]); put(mats.ballGlass, new THREE.SphereGeometry(0.044, 18, 14), [on[0], up + 0.047, on[2]]); }
          x += l;
          return;
        }
        const mid = [x + much / 2, y + 0.001, -0.14];
        if (what === 'armillary') armillary(local, mats, mid, 0.108, 0.5);
        if (what === 'instrument') instrument(local, mats, mid);
        if (what === 'globe') globe(local, mats, mid, 0.118);
        if (what === 'jar') jar(local, mats, mid, 0.33);
        x += much;
      });
    });
    // On top.
    const crown = CASE.tall + 0.001;
    if (b === 2) {
      const pot = [0.04, crown, -0.16];
      put(mats.pot, turned([[0.001, 0], [0.09, 0], [0.12, 0.04], [0.14, 0.13], [0.15, 0.135], [0.15, 0.16], [0.13, 0.16]], 20), pot);
      trailing(local, mats.green, [pot[0], pot[1] + 0.14, pot[2]], { heap: LOW ? 90 : 620, spread: 0.36, tall: 0.3, size: LOW ? 0.1 : 0.07, seed: 7, falls: [[0, 0.62, 0.24], [-0.5, 0.75, 0.27], [-0.95, 0.6, 0.33], [0.45, 0.34, 0.25], [0.8, 0.36, 0.32], [-0.25, 0.5, 0.24], [-1.3, 0.3, 0.42], [1.2, 0.3, 0.44]] });
    }
    if (b === 0) {
      const pot = [-0.36, crown, -0.16];
      put(mats.pot, turned([[0.001, 0], [0.055, 0], [0.075, 0.03], [0.085, 0.09], [0.092, 0.095], [0.092, 0.11], [0.08, 0.11]], 16), pot);
      trailing(local, mats.green, [pot[0], pot[1] + 0.1, pot[2]], { heap: LOW ? 30 : 190, spread: 0.18, tall: 0.16, size: LOW ? 0.07 : 0.042, seed: 11, falls: [[0.1, 0.36, 0.2], [-0.4, 0.28, 0.22], [0.5, 0.24, 0.2]] });
      jar(local, mats, [0.02, crown, -0.16], 0.17);
      globe(local, mats, [0.2, crown, -0.17], 0.045);
    }
    if (b === 1) {
      lying(local, mats, [0.12, crown, -0.12], 0.045, 0.4, 0.26, 0.06, 6, 0.95, 0);
      lying(local, mats, [0.1, crown + 0.045, -0.12], 0.04, 0.36, 0.24, -0.08, 0, 1.0, 0);
    }
  }
  pile.done();
}

///////////////
// The wingback, its table and the lamps
///////////////

const NAIL = new THREE.SphereGeometry(0.009, 5, 3);                // an upholstery nail's head

// A lampshade of stretched silk, eight panels bellied between their ribs, open at both ends, its middle
// at the origin: "top" and "bottom" its radii, "tall" its height.
function silkShade(top, bottom, tall) {
  return sheet(LOW ? 24 : 48, 8, (u, v) => {
    const a = u * TAU;
    const r = top + (bottom - top) * (0.3 * v + 0.7 * v ** 1.9);
    const rib = 1 - 0.055 * Math.abs(Math.sin(u * Math.PI * 8)) ** 0.7;
    return [Math.sin(-a) * r * rib, tall * (0.5 - v), Math.cos(a) * r * rib];
  }, (u, v) => [u * 8, 1 - v], true);
}

// The silk as it glows: hot round the bulb, falling to amber at its foot and its ribs, a trimmed band
// top and bottom. One panel to the drawing.
function drawSilk(pen, w, h) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  for (const [t, ink] of [[0, '#C27A34'], [0.12, '#E8AC5E'], [0.42, '#FFE2A8'], [0.62, '#FFD48C'], [0.86, '#DC9444'], [1, '#A45E22']]) fall.addColorStop(t, ink);
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  blot(pen, w / 2, h * 0.5, w * 0.6, h * 0.36, '255,246,214', 0.75);
  for (const x of [0, w]) {
    const edge = pen.createLinearGradient(x, 0, x ? w * 0.84 : w * 0.16, 0);
    edge.addColorStop(0, 'rgba(120,58,16,0.85)');
    edge.addColorStop(0.35, 'rgba(150,80,26,0.3)');
    edge.addColorStop(1, 'rgba(150,80,26,0)');
    pen.fillStyle = edge;
    pen.fillRect(0, 0, w, h);
  }
  for (const [y, t] of [[0, 0.045], [h * 0.945, 0.055]]) { pen.fillStyle = '#8E5420'; pen.fillRect(0, y, w, h * t); pen.fillStyle = '#D89A4C'; for (let x = 0; x < w; x += w / 14) pen.fillRect(x, y + h * t * 0.3, w / 30, h * t * 0.4); }
}

const STEM = [[0.001, 0], [0.085, 0], [0.09, 0.008], [0.084, 0.02], [0.05, 0.03], [0.034, 0.042], ...bead(0.02, 0.045, 0.014), [0.018, 0.07], [0.032, 0.1], [0.04, 0.135], [0.034, 0.17], [0.016, 0.2], ...bead(0.014, 0.205, 0.016), [0.011, 0.25], [0.011, 0.36]];

// A lamp of turned brass with a silk shade and its fringe, its glow about it: its foot at "place", its
// shade's middle "tall" up. The shade's own mesh is lit as it is drawn.
function silkLamp(room, pile, mats, place, tall, shade) {
  const [top, bottom, high] = shade;
  pile.put(mats.brass, bar([[0, 0.2, 0], [0, tall + high * 0.55, 0]], 0.0065, 2, 6), place);
  pile.put(mats.brass, turned([[0.001, 0], [0.012, 0.004], [0.007, 0.014], [0.011, 0.024], [0.001, 0.036]], 10), [place[0], place[1] + tall + high * 0.53, place[2]]);
  const mesh = new THREE.Mesh(silkShade(top, bottom, high), mats.silk);
  mesh.position.set(place[0], place[1] + tall, place[2]);
  room.add(mesh);
  const foot = place[1] + tall - high / 2 + 0.006;
  const n = LOW ? 12 : 24;
  for (let k = 0; k < n; k += 1) {
    const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
    pile.put(mats.litFringe, fringe([place[0] + Math.sin(a) * bottom * 0.975, foot, place[2] + Math.cos(a) * bottom * 0.975], [place[0] + Math.sin(b) * bottom * 0.975, foot, place[2] + Math.cos(b) * bottom * 0.975], 0.03, 4, k));
  }
  glow(room, '#FFB45C', bottom * 5.2, place[0], place[1] + tall - 0.02, place[2], 0.34);
}

// The standing lamp at the bed's head and the round table by the bed, where the fob watch is left.
function bedside(room, pile, mats) {
  const watch = anchors.fobwatch.at;
  pile.put(mats.walnut, flatGrain(turned([[0.001, 0.03], [0.286, 0.03], [0.3, 0.022], [0.302, 0.012], [0.292, 0.004], [0.27, 0], [0.001, 0]].reverse(), 36)), [watch[0], watch[1] - 0.032, watch[2]]);
  pile.put(mats.walnut, turned(PEDESTAL.map(([r, y]) => [r * 0.95, y * 0.87]), 18), [watch[0], LEVEL, watch[2]]);
  const foot = [BEDLAMP[0], LEVEL, BEDLAMP[2]];
  pile.put(mats.brass, turned([[0.001, 0], [0.15, 0], [0.156, 0.012], [0.14, 0.03], [0.07, 0.05], [0.03, 0.075], ...bead(0.02, 0.09, 0.03), [0.016, 0.14], [0.014, 0.6], ...bead(0.015, 0.61, 0.035), [0.014, 0.66], [0.026, 0.8], [0.034, 0.9], [0.026, 1.0], ...bead(0.014, 1.03, 0.03), [0.01, 1.2]], 18), foot);
  silkLamp(room, pile, mats, foot, BEDLAMP[1] - LEVEL + 0.06, [0.1, 0.225, 0.3]);
}

const PEDESTAL = [[0.001, 0], [0.19, 0], [0.196, 0.014], [0.186, 0.03], [0.15, 0.042], [0.085, 0.056], [0.05, 0.08], [0.042, 0.1], ...bead(0.044, 0.104, 0.024), [0.036, 0.15], [0.046, 0.21], [0.064, 0.28], [0.066, 0.32], [0.05, 0.38], ...bead(0.036, 0.395, 0.022), ...bead(0.032, 0.425, 0.018), [0.028, 0.47], [0.036, 0.53], [0.05, 0.57], [0.09, 0.6], [0.092, 0.628]];

// A turned top's grain laid straight across it, as a board's is.
function flatGrain(geometry) {
  const { position: p, uv } = geometry.attributes;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) + p.getY(i), p.getZ(i));
  return geometry;
}

// The little table by the wingback: a dished top on a turned pedestal, the lamp, a teapot, a cup on its
// saucer and a letter or two.
function teaTable(room, pile, mats) {
  const [tx, , tz] = TABLE.at;
  const top = LEVEL + TABLE.top;
  pile.put(mats.walnut, flatGrain(turned([[0.27, -0.03], [TABLE.r - 0.006, -0.026], [TABLE.r, -0.014], [TABLE.r - 0.002, -0.004], [TABLE.r - 0.014, 0], [TABLE.r - 0.022, -0.005], [0.001, -0.005]], 44)), [tx, top, tz]);
  pile.put(mats.walnut, turned(PEDESTAL, 22), [tx, LEVEL, tz]);
  const lamp = [TABLELAMP[0], top - 0.005, TABLELAMP[2]];
  pile.put(mats.brass, turned(STEM, 20), lamp);
  silkLamp(room, pile, mats, lamp, 0.46, [0.095, 0.205, 0.26]);
  // Seen from the middle of the room the tea things stand to the left of the lamp.
  const pot = [tx - 0.15, top - 0.005, tz + 0.02];
  const turn = 0.35;
  pile.put(mats.china, turned([[0.001, 0], [0.04, 0], [0.042, 0.008], [0.05, 0.014], [0.078, 0.045], [0.086, 0.075], [0.08, 0.102], [0.056, 0.124], [0.04, 0.13], [0.041, 0.135], [0.034, 0.146], [0.012, 0.155], [0.008, 0.16], [0.013, 0.168], [0.001, 0.178]], 26), pot);
  pile.put(mats.china, bar([[-0.074, 0.05, 0], [-0.105, 0.066, 0], [-0.118, 0.1, 0], [-0.142, 0.128, 0]], (t) => 0.018 - 0.0095 * t, 14, 10), pot, [0, turn, 0]);
  pile.put(mats.china, bar([[0.07, 0.108, 0], [0.108, 0.122, 0], [0.13, 0.09, 0], [0.112, 0.052, 0], [0.078, 0.042, 0]], 0.0062, 20, 7), pot, [0, turn, 0]);
  const cup = [tx - 0.07, top - 0.005, tz + 0.2];
  pile.put(mats.china, turned([[0.001, 0], [0.036, 0], [0.05, 0.006], [0.068, 0.014], [0.07, 0.016], [0.05, 0.011], [0.02, 0.008], [0.001, 0.008]], 24), cup);
  pile.put(mats.china, turned([[0.001, 0.008], [0.02, 0.009], [0.023, 0.016], [0.034, 0.03], [0.04, 0.056], [0.042, 0.062], [0.038, 0.06], [0.03, 0.034], [0.001, 0.026]], 22), cup);
  pile.put(mats.china, torus(0.015, 0.0035, 5, 12), [cup[0] + 0.048, cup[1] + 0.04, cup[2]]);
  for (const [dx, dz, t] of [[0.12, 0.13, 0.5], [0.16, 0.04, -0.3]]) pile.put(mats.script, block(0.1, 0.003, 0.15, 0.001), [tx + dx, top - 0.002, tz + dz], [0, t, 0]);
}

// The wingback in the room, its cushion and its plaid, which stay; the chair itself hand-built until the
// modelled one is read (furnish()). Its back is to the bookcase (local +z).
function wingback(room, mats, stands) {
  const spot = at(CHAIR.a, CHAIR.r, LEVEL);
  const chair = stand(room, spot, Math.atan2(spot[0] - CX, spot[2] - CZ) - 0.12);
  chair.scale.setScalar(1.15);
  const made = new THREE.Group();
  chair.add(made);
  const seat = heap(made);
  const velvet = mats.velvet;
  const leg = new THREE.LatheGeometry([[0.001,0],[0.02,0],[0.026,0.025],[0.018,0.05],[0.03,0.09],[0.034,0.12],[0.03,0.16],[0.001,0.16]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  for (const k of [-1, 1]) for (const j of [-1, 1]) seat.put(mats.walnut, leg, [k * 0.31, 0, j * 0.27]);
  seat.put(velvet, new THREE.BoxGeometry(0.74, 0.24, 0.64), [0, 0.28, 0]);
  seat.put(velvet, plump(0.54, 0.56, 0.16, 8), [0, 0.43, -0.06], [-Math.PI / 2, 0, 0]);
  seat.put(mats.tufted, new THREE.BoxGeometry(0.6, 0.76, 0.12), [0, 0.84, 0.27], [0.1, 0, 0]);
  seat.put(velvet, new THREE.CylinderGeometry(0.07, 0.07, 0.6, 12).rotateZ(Math.PI / 2), [0, 1.22, 0.31]);
  // The wings: from the arm's back half sweeping up and out to the back's top.
  const wing = new THREE.Shape();
  for (const [i, [z, y]] of [[0.02, 0.6], [0.0, 0.82], [0.05, 1.02], [0.14, 1.16], [0.26, 1.2], [0.34, 1.16], [0.34, 0.6]].entries()) {
    if (i === 0) wing.moveTo(-z, y);
    else wing.lineTo(-z, y);
  }
  const wingGeometry = new THREE.ExtrudeGeometry(wing, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 4 }).rotateY(Math.PI / 2);
  for (const k of [-1, 1]) {
    seat.put(velvet, wingGeometry, [k * 0.35 - 0.035, 0, 0]);
    // The arm, rolled outward, its scrolled front edged with brass nails.
    seat.put(velvet, new THREE.BoxGeometry(0.11, 0.28, 0.62), [k * 0.35, 0.52, -0.03]);
    seat.put(velvet, new THREE.CylinderGeometry(0.08, 0.08, 0.62, 14).rotateX(Math.PI / 2), [k * 0.38, 0.68, -0.03]);
    seat.put(velvet, new THREE.CylinderGeometry(0.088, 0.088, 0.03, 14).rotateX(Math.PI / 2), [k * 0.38, 0.68, -0.345]);
    seat.put(velvet, new THREE.BoxGeometry(0.12, 0.32, 0.03), [k * 0.36, 0.46, -0.345]);
    for (let n = 0; n < 9; n += 1) {
      const a = -0.6 + (n / 8) * 3.6;
      seat.put(mats.brass, NAIL, [k * 0.38 + k * Math.cos(a) * 0.078, 0.68 + Math.sin(a) * 0.078, -0.362]);
    }
  }
  for (let n = 0; n < 13; n += 1) seat.put(mats.brass, NAIL, [-0.3 + n * 0.05, 0.385, -0.322]);
  seat.done();
  stands.chair = made;
  stands.wing = chair;
  const pile = crew(chair);
  pile.put(mats.russet, plump(0.46, 0.36, 0.17, LOW ? 8 : 18, 8), [0.03, 0.72, 0.1], [0.34, 0, 0.05]);
  // The plaid over the arm on the table's side, falling to a long fringe.
  const fall = [[0.25, 0.63], [0.31, 0.765], [0.42, 0.8], [0.52, 0.775], [0.574, 0.71], [0.584, 0.58], [0.58, 0.42], [0.58, 0.25]].map(([x, y]) => [-x, y]);
  pile.put(mats.plaid, thrown(fall, 0.56, { cols: 44, rows: 36, wave: 0.03, folds: 4.4, seed: 4, from: 0.3 }), [0, 0, -0.12]);
  pile.put(mats.fringe, fringe([-0.58, 0.255, -0.35], [-0.58, 0.255, 0.1], 0.17, 54, 3));
  pile.done();
  chair.traverse((o) => { if (o.isMesh) o.name ||= 'tardis-zero-wingback'; });
}

///////////////
// The window and the pictures
///////////////

// The round window on the stars, opposite the door: a heavy bronze ring with bosses at its quarters, a
// deep reveal set with small panes and studs, and an inner ring about the glass.
function window_(room, pile, mats) {
  const [x, y, z] = WINDOW;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.71, 48), new THREE.MeshBasicMaterial({ map: night(), toneMapped: false }));
  glass.position.set(x, y, z + 0.012);
  room.add(glass);
  const lathe = (section, sides, material) => pile.put(material, sheet(sides, section.length - 1, (u, v) => {
    const [r, d] = section[Math.round(v * (section.length - 1))];
    return [Math.cos(u * TAU) * r, Math.sin(u * TAU) * r, d];
  }, (u, v) => [section[Math.round(v * (section.length - 1))][0], u * TAU], true), [x, y, z]);
  const n = LOW ? 36 : 72;
  lathe([[1.055, -0.1], [1.06, 0.03], [1.044, 0.08], [1.016, 0.108], [0.985, 0.112], [0.96, 0.098], [0.948, 0.07], [0.94, 0.062], [0.932, 0.076], [0.918, 0.08], [0.906, 0.066], [0.9, 0.03]], n, mats.bronze);
  lathe([[0.902, 0.04], [0.88, 0.03], [0.76, 0.02], [0.752, 0.026]], n, mats.night);
  lathe([[0.762, 0.012], [0.758, 0.046], [0.742, 0.058], [0.724, 0.056], [0.712, 0.04], [0.706, 0.012]], n, mats.bronze);
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU + 0.1;
    pile.put(mats.bronze, block(0.13, 0.014, 0.016, 0.004), [x + Math.cos(a) * 0.822, y + Math.sin(a) * 0.822, z + 0.036], [0, 0, a]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.013, 8, 6), [x + Math.cos(a) * 0.735, y + Math.sin(a) * 0.735, z + 0.06]);
  }
  // The bosses: a great ball at its crown, collared knobs at either side and below.
  for (const [a, r] of [[Math.PI / 2, 0.115], [0, 0.08], [Math.PI, 0.08], [-Math.PI / 4, 0.062], [-3 * Math.PI / 4, 0.062], [Math.PI / 4, 0.062], [3 * Math.PI / 4, 0.062]]) {
    const c = [x + Math.cos(a) * 1.005, y + Math.sin(a) * 1.005, z + 0.115];
    pile.put(mats.bronze, new THREE.SphereGeometry(r, 18, 12), c);
    pile.put(mats.bronze, bar([[c[0] - Math.sin(a) * r * 1.25, c[1] + Math.cos(a) * r * 1.25, z + 0.07], [c[0] + Math.sin(a) * r * 1.25, c[1] - Math.cos(a) * r * 1.25, z + 0.07]], 0.074, 1, 16));
  }
}

// The pictures hang between the roundels: "u" in places round the wall (25 to the turn, the roundels'
// own), its middle's height, its size and what it shows. The great chart hangs in a roundel's place.
const PICTURES = [
  [14, 2.3, 0.56, 0.78, 'chart'], [14.5, 2.44, 0.44, 0.36, 'towers'], [16, 1.83, 0.44, 0.36, 'ship'], [18, 3.05, 0.52, 0.42, 'castle'], [20, 3.05, 0.4, 0.32, 'moor'],
  [11.5, 2.44, 0.42, 0.36, 'city'], [11.5, 1.24, 0.36, 0.36, 'seal'], [10, 3.05, 0.42, 0.34, 'ship'], [7, 3.05, 0.5, 0.42, 'castle'], [6, 1.83, 0.42, 0.52, 'chart'],
  [4.5, 2.44, 0.44, 0.34, 'lake'], [3, 1.83, 0.42, 0.52, 'towers'], [21, 1.83, 0.42, 0.52, 'city'], [22.5, 2.44, 0.36, 0.3, 'moor'],
];

// Old oils, each a few broad glazes under brown varnish, light behind dark shapes; or ink on parchment.
function drawPicture(kind, seed) {
  return (pen, w, h) => {
    const glaze = (ink, a, x, y, rx, ry) => blot(pen, x * w, y * h, rx * w, ry * h, ink, a);
    if (kind === 'chart') {
      pen.fillStyle = '#C4A070';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 30; k += 1) glaze(k % 2 ? '96,60,26' : '236,208,158', 0.16, hash(k * 3 + seed), hash(k * 5 + seed), 0.3, 0.2);
      pen.strokeStyle = pen.fillStyle = 'rgba(58,32,14,0.85)';
      const c = [w * 0.5, h * 0.42];
      const ring = (r, x = c[0], y = c[1], wide = 1.4) => { pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r * w, 0, TAU); pen.stroke(); };
      for (const r of [0.36, 0.34, 0.25, 0.17, 0.08]) ring(r);
      for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; pen.lineWidth = 0.9; pen.beginPath(); pen.moveTo(c[0] + Math.cos(a) * w * 0.08, c[1] + Math.sin(a) * w * 0.08); pen.lineTo(c[0] + Math.cos(a) * w * (k % 3 ? 0.34 : 0.4), c[1] + Math.sin(a) * w * (k % 3 ? 0.34 : 0.4)); pen.stroke(); ring(0.02, c[0] + Math.cos(a + 0.26) * w * 0.25, c[1] + Math.sin(a + 0.26) * w * 0.25, 1); }
      for (const [x, y, r] of [[0.18, 0.86, 0.09], [0.5, 0.88, 0.07], [0.82, 0.86, 0.09], [0.12, 0.1, 0.05], [0.88, 0.1, 0.05]]) { ring(r, x * w, y * h); ring(r * 0.55, x * w, y * h, 1); }
      for (let k = 0; k < 7; k += 1) pen.fillRect(w * 0.3, h * (0.76 + k * 0.012), w * (0.4 - 0.16 * hash(k)), 1);
      pen.lineWidth = 2;
      pen.strokeRect(w * 0.04, h * 0.03, w * 0.92, h * 0.94);
      return;
    }
    if (kind === 'seal') {
      pen.fillStyle = '#2A2018';
      pen.fillRect(0, 0, w, h);
      gallifreyan(pen, w / 2, h / 2, w * 0.36, '#B08444', 7);
      return;
    }
    // A view: a lit sky, far shapes pale and near ones dark, and water taking the light.
    const line = 0.62;
    const [high, low] = { lake: ['#46525A', '#D9A868'], moor: ['#3E4650', '#C69866'], castle: ['#4A5058', '#DCA466'], towers: ['#54504E', '#E0AC70'], city: ['#7E6A50', '#D8B484'], ship: ['#3C4854', '#C89860'] }[kind];
    const sky = pen.createLinearGradient(0, 0, 0, h * line);
    sky.addColorStop(0, high);
    sky.addColorStop(1, low);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 22; k += 1) glaze(k % 2 ? '58,50,50' : '244,206,150', 0.2, hash(k * 3.1 + seed), 0.08 + 0.4 * hash(k * 5.7 + seed), 0.16 + 0.16 * hash(k), 0.03 + 0.05 * hash(k * 2));
    glaze('255,226,166', 0.85, 0.36 + 0.3 * hash(seed), line - 0.1, 0.24, 0.16);
    const far = (ink, base, rough, k) => { pen.fillStyle = ink; pen.beginPath(); pen.moveTo(0, h); for (let i = 0; i <= 24; i += 1) pen.lineTo((i / 24) * w, h * (base - rough * hash(seed * 7 + k * 31 + i))); pen.lineTo(w, h); pen.fill(); };
    far('rgba(96,84,80,0.75)', line, 0.09, 1);
    const spire = (x, tall, wide, ink) => { pen.fillStyle = ink; pen.fillRect((x - wide / 2) * w, (line - tall) * h, wide * w, tall * h); pen.beginPath(); pen.moveTo((x - wide * 0.7) * w, (line - tall) * h); pen.lineTo(x * w, (line - tall - wide * 2.4) * h); pen.lineTo((x + wide * 0.7) * w, (line - tall) * h); pen.fill(); };
    if (kind === 'castle' || kind === 'towers') for (let k = 0; k < 6; k += 1) spire(0.26 + 0.07 * k + 0.02 * hash(k + seed), (kind === 'castle' ? 0.12 : 0.2) + 0.2 * hash(k * 3 + seed), 0.045 + 0.02 * hash(k * 5), 'rgba(38,30,30,0.92)');
    if (kind === 'city') for (let k = 0; k < 16; k += 1) spire(0.08 + 0.056 * k, 0.08 + 0.3 * hash(k * 3 + seed) * Math.sin(((k + 1) / 17) * Math.PI), 0.034, k % 2 ? 'rgba(74,56,44,0.9)' : 'rgba(110,86,66,0.85)');
    const water = pen.createLinearGradient(0, h * line, 0, h);
    water.addColorStop(0, kind === 'moor' ? '#6A5636' : '#B08A5C');
    water.addColorStop(1, '#1E1A18');
    pen.fillStyle = water;
    pen.fillRect(0, h * line, w, h);
    for (let k = 0; k < 40; k += 1) { pen.fillStyle = k % 2 ? 'rgba(24,18,18,0.3)' : 'rgba(248,206,146,0.28)'; pen.fillRect(hash(k * 1.9 + seed) * w, h * (line + 0.34 * hash(k * 2.7)), w * (0.05 + 0.18 * hash(k)), h * 0.008); }
    if (kind === 'ship') {
      // A three-master under sail, and her long reflection.
      const x = 0.42 + 0.14 * hash(seed);
      pen.fillStyle = 'rgba(24,16,14,0.95)';
      pen.beginPath();
      pen.moveTo((x - 0.17) * w, (line - 0.01) * h); pen.lineTo((x + 0.19) * w, (line - 0.03) * h); pen.lineTo((x + 0.13) * w, (line + 0.05) * h); pen.lineTo((x - 0.12) * w, (line + 0.05) * h);
      pen.fill();
      for (const [dx, tall] of [[-0.09, 0.3], [0.01, 0.4], [0.1, 0.32]]) for (let s = 0; s < 3; s += 1) { const [y0, y1] = [line - 0.05 - (tall * s) / 3, line - 0.05 - (tall * (s + 0.86)) / 3]; const half = 0.052 - 0.012 * s; pen.fillStyle = s % 2 ? 'rgba(206,178,136,0.95)' : 'rgba(186,154,112,0.95)'; pen.beginPath(); pen.moveTo((x + dx - half) * w, y0 * h); pen.quadraticCurveTo((x + dx) * w, (y0 - 0.02) * h, (x + dx + half) * w, y0 * h); pen.lineTo((x + dx + half * 0.8) * w, y1 * h); pen.lineTo((x + dx - half * 0.8) * w, y1 * h); pen.fill(); }
      glaze('20,14,12', 0.6, x, line + 0.1, 0.16, 0.05);
    } else far('rgba(22,18,14,0.95)', 1.0, 0.16, 5);
    if (kind !== 'ship') for (let k = 0; k < 14; k += 1) glaze('20,18,12', 0.9, (hash(seed + k) < 0.5 ? 0 : 0.86) + 0.14 * hash(k * 3), 0.6 + 0.3 * hash(k * 5), 0.07, 0.1);
  };
}

function pictures(room, pile, mats) {
  // Every picture is painted into one sheet, each in its own cell, and hung as one mesh.
  const cells = 4;
  mats.painted.map = canvasTex(1024, 1024, (pen, w) => {
    const c = w / cells;
    PICTURES.forEach(([, , pw, ph, kind], k) => {
      const [cw, ch] = pw > ph ? [c, (c * ph) / pw] : [(c * pw) / ph, c];
      pen.save();
      pen.translate((k % cells) * c, Math.floor(k / cells) * c);
      pen.beginPath();
      pen.rect(0, 0, cw, ch);
      pen.clip();
      drawPicture(kind, k + 3)(pen, cw, ch);
      // Old varnish: brown, darker toward the edges, a fine crackle in it.
      pen.fillStyle = 'rgba(120,72,24,0.14)';
      pen.fillRect(0, 0, cw, ch);
      const age = pen.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.25, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
      age.addColorStop(0, 'rgba(60,40,10,0)');
      age.addColorStop(1, 'rgba(30,16,4,0.62)');
      pen.fillStyle = age;
      pen.fillRect(0, 0, cw, ch);
      pen.restore();
    });
  });
  const section = [[0, -0.045], [0.022, -0.043], [0.03, -0.034], [0.026, -0.024], [0.016, -0.016], [0.02, -0.006], [0.012, 0.003], [0.004, 0.004]];
  const own = new THREE.Object3D();
  PICTURES.forEach(([u, y, w, h], k) => {
    const a = u * TILE;
    const plane = new THREE.PlaneGeometry(w, h);
    const [cw, ch] = w > h ? [1, h / w] : [w / h, 1];
    const [x0, y0] = [(k % cells) / cells, Math.floor(k / cells) / cells];
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, x0 + (uv.getX(i) * cw) / cells, 1 - y0 - ((1 - uv.getY(i)) * ch) / cells);
    const hang = new THREE.Matrix4().makeRotationY(a + Math.PI);
    hang.setPosition(...at(a, R - 0.05, LEVEL + y));
    pile.lay(mats.painted, plane, hang.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.012)));
    // The frame: a gilt moulding mitred round it, its outer edge highest.
    for (const [long, off, turn] of [[w, h / 2, 0], [h, w / 2, -Math.PI / 2], [w, h / 2, Math.PI], [h, w / 2, Math.PI / 2]]) {
      const side = [];
      for (const [z0, out] of section) side.push([z0, -out]);
      const strip = moulding(side.reverse(), long);
      // Cut its ends to the corner: longer the farther out from the picture.
      const p = strip.attributes.position;
      for (let i = 0; i < p.count; i += 1) p.setX(i, p.getX(i) + Math.sign(p.getX(i)) * p.getY(i));
      own.rotation.set(0, 0, turn);
      own.position.set(-Math.sin(turn) * off, Math.cos(turn) * off, 0);
      own.updateMatrix();
      pile.lay(mats.frame, strip, hang.clone().multiply(own.matrix));
    }
  });
}

///////////////
// The zero field
///////////////

// The ring in the floor, a tube of rose light let into the stone with its glow about it, a faint pool of
// light inside it, and the things that float over it.
function field(room, mats) {
  // Its light on the stone either side: a flat band, brightest at the tube and gone at its edges.
  const halo = sheet(96, 6, (u, v) => { const r = FIELD - 0.22 + 0.36 * v; return [Math.sin(u * TAU) * r, 0, Math.cos(u * TAU) * r]; }, (u, v) => [u, v]);
  halo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: halo.attributes.uv.count }, (_, i) => { const d = Math.abs(halo.attributes.uv.getY(i) - 0.5) * 2; const k = Math.max(0, 1 - d) ** 2; return [k, k, k]; }).flat(), 3));
  const ring = new THREE.Mesh(halo, basic('#8C5A6A', { additive: true, opacity: 0.8 }));
  ring.material.vertexColors = true;
  ring.material.side = THREE.DoubleSide;
  ring.name = 'zero-field';
  ring.position.set(CX, LEVEL + 0.022, CZ);
  ring.renderOrder = 2;
  room.add(ring);
  // The tube: a white heart, rose at its sides where it curves away.
  const tube = new THREE.Mesh(new THREE.TorusGeometry(FIELD - 0.04, 0.034, 10, 96).rotateX(Math.PI / 2).scale(1, 0.62, 1), new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false }));
  tube.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTubeN;\nvarying vec3 vTubeV;').replace('#include <project_vertex>', '#include <project_vertex>\nvTubeN = normalMatrix * normal;\nvTubeV = -mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTubeN;\nvarying vec3 vTubeV;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat face = abs(dot(normalize(vTubeN), normalize(vTubeV)));\ndiffuseColor.rgb *= mix(vec3(0.78, 0.36, 0.46), vec3(1.0, 0.87, 0.9), smoothstep(0.1, 0.95, face));');
  };
  tube.material.customProgramCacheKey = () => 'tardis-zero-tube';
  tube.position.set(CX, LEVEL + 0.006, CZ);
  room.add(tube);
  // The bronze lips it is set between.
  for (const r of [FIELD - 0.088, FIELD + 0.008]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.007, 5, 90).rotateX(Math.PI / 2), mats.bronze);
    lip.position.set(CX, LEVEL + 0.006, CZ);
    room.add(lip);
  }
  const pool = new THREE.Mesh(new THREE.CircleGeometry(FIELD - 0.08, 48).rotateX(-Math.PI / 2), basic('#6A60B0', { additive: true, opacity: 0.07 }));
  pool.position.set(CX, LEVEL + 0.012, CZ);
  room.add(pool);

  const things = [];
  const add = (mesh, y, spin) => {
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.userData = { y, spin, x: mesh.position.x, z: mesh.position.z };
    mesh.position.set(0, 0, 0);
    holder.position.set(CX + holder.userData.x, LEVEL + y, CZ + holder.userData.z);
    room.add(holder);
    things.push(holder);
  };
  const book = new THREE.Group();
  const cover = std('#5A1E22', { rough: 0.8 });
  const pages = std('#F0E8D4', { rough: 0.9 });
  for (const k of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.21), cover);
    side.position.set(k * 0.075 * Math.cos(0.3), k * 0.0, 0);
    side.rotation.z = -k * 0.3;
    book.add(side);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.2), pages);
    leaf.position.set(k * 0.07 * Math.cos(0.3), 0.014, 0);
    leaf.rotation.z = -k * 0.3;
    book.add(leaf);
  }
  book.position.set(-0.98, 0, 0.2);
  add(book, 1.25, 0.11);
  const cup = new THREE.Group();
  const china = std('#F4F2EE', { rough: 0.3, flat: false });
  cup.add(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.03, 0], [0.045, 0.02], [0.05, 0.075], [0.046, 0.075], [0.04, 0.02], [0.001, 0.012]].map(([r, y]) => new THREE.Vector2(r, y)), 14), china));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 4, 10, Math.PI), china);
  handle.position.set(0.05, 0.04, 0);
  handle.rotation.z = -Math.PI / 2;
  cup.add(handle);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.012, 16), china);
  saucer.position.y = -0.06;
  cup.add(saucer);
  cup.position.set(0.98, 0, -0.1);
  add(cup, 1.55, -0.09);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), std('#9A1A14', { rough: 0.5, flat: false }));
  ball.position.set(0.9, 0, 0.42);
  add(ball, 0.95, 0.3);
  const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.24, 1, 4), std('#F4F0E8', { rough: 1, side: THREE.DoubleSide, emissive: '#C8C4D0', ei: 0.5 }));
  feather.position.set(-0.96, 0, -0.25);
  add(feather, 1.85, 0.05);
  const pocket = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mats.brass);
  pocket.position.set(0, 0, 0);
  add(pocket, 2.1, 0.2);
  return { ring, pool, tube, things };
}

///////////////
// The room
///////////////

// The room's fill, dim and warm, as light lies between lamps, for the wear (storyboard/wear); and what
// its metals and polished wood mirror.
palette(SHIP, { sky: new THREE.Color('#FFD9BA').multiplyScalar(0.2), ground: new THREE.Color('#A07058').multiplyScalar(0.14), ahead: new THREE.Color('#000000') });
let lamped = null;
const lampsRound = () => (lamped ??= lampedRoom());
surroundings(SHIP, lampsRound);

const page = () => typeof globalThis.document?.createElementNS === 'function' && !LOW;

function materials() {
  const small = LOW ? 256 : 512;
  // With nothing to mirror, as at the lowest graphics level, metal is drawn half as cloth is or it reads black.
  const plain = (color, rough, metal = 0, side = THREE.FrontSide) => std(color, { rough, metal: LOW ? Math.min(metal, 0.25) : metal, flat: false, side });
  const plaster = skinned(LOW ? 256 : 1024, LOW ? 256 : 1024, drawPlaster('#AC8A6C', '246,214,178', '46,26,16', { count: 1500, big: 0.8, deep: 0.5, grit: LOW ? 0 : 16000, pits: LOW ? 0 : 2600 }), { rough: 0.78, strength: 3.2, tile: TAU * R / 17 });
  plaster.lightMap = canvasTex(LOW ? 1024 : 2048, LOW ? 160 : 320, drawWallLight);
  plaster.lightMap.channel = 1;
  plaster.lightMap.wrapS = THREE.RepeatWrapping;
  plaster.lightMapIntensity = 6.6;
  const domed = skinned(small, small, drawPlaster('#8A7C80', '224,190,172', '44,30,32', { count: 900, big: 4, washes: 0, cracks: 0, grit: LOW ? 0 : 2600 }), { rough: 0.6, strength: 2.2, tile: 1.4 });
  domed.lightMap = canvasTex(LOW ? 768 : 1536, LOW ? 128 : 256, drawDomeLight);
  domed.lightMap.channel = 1;
  domed.lightMapIntensity = 4.4;
  const stone = new THREE.MeshStandardMaterial({ map: canvasTex(LOW ? 512 : 2048, LOW ? 512 : 2048, drawStone('colour')), roughness: 0.36 });
  const inlay = new THREE.MeshStandardMaterial({ map: canvasTex(LOW ? 512 : 1024, LOW ? 512 : 1024, drawInlay('colour')), roughness: 0.34 });
  if (!LOW) {
    const grain = domed.normalMap;                  // the same trowelled relief, laid finer on the stone
    for (const [material, gloss, size, repeat] of [[stone, drawStone('gloss'), 1024, 10], [inlay, drawInlay('gloss'), 1024, 3.4]]) {
      material.roughnessMap = material.metalnessMap = dataTex(size, size, gloss);
      material.roughness = material.metalness = 1;
      if (grain) {
        material.normalMap = grain.clone();
        material.normalMap.repeat.set(repeat, repeat);
        material.normalScale.set(0.3, 0.3);
      }
    }
  }
  stone.emissive.set('#FFFFFF');
  stone.emissiveMap = canvasTex(LOW ? 256 : 512, LOW ? 256 : 512, drawMoon);
  const walnut = skinned(small, small, drawWalnut, { rough: 0.38, strength: 1.2, gloss: true, tile: 0.7, bump: 0.5 });
  const drape = skinned(LOW ? 256 : 512, LOW ? 512 : 1024, drawDrape, { rough: 0.8, strength: 1.6, gloss: true, side: THREE.DoubleSide, tinted: true });
  const linen = skinned(small, small, drawLinen, { rough: 0.92, strength: 1.6, side: THREE.DoubleSide, bump: 0.8 });
  linen.color.set('#D4C2B8');
  const blanket = linen.clone();
  blanket.color.set('#A89088');
  const bronze = skinned(small, small, drawBronze, { rough: 0.4, metal: LOW ? 0.25 : 0.95, strength: 1.2, gloss: true, tile: 1.3 });
  const silkMap = canvasTex(128, 256, drawSilk);
  silkMap.wrapS = THREE.RepeatWrapping;
  const silk = new THREE.MeshBasicMaterial({ map: silkMap, side: THREE.DoubleSide, toneMapped: false });
  const lens = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, drawLens), vertexColors: true, toneMapped: false });
  // The bookcase stands in its own shade, its wood a tone darker.
  const shelfWood = walnut.clone();
  shelfWood.color.set('#A4745A');
  const books = skinned(1024, 1024, drawSpines, { rough: 0.6, strength: 2, gloss: true, tinted: true });
  if (!LOW) { books.emissiveMap = books.map; books.emissive.set('#FFB880'); books.emissiveIntensity = 0.26; }
  return {
    plaster, dome: domed, stone, inlay, walnut, shelfWood, drape, linen, blanket, bronze, silk, lens, books,
    rim: skinned(small, 64, drawRim, { rough: 0.45, metal: LOW ? 0.15 : 0.5, strength: 2.4, gloss: true, tile: 1 }),
    gilt: plain('#A87434', 0.34, 0.85),
    brass: plain('#C8964A', 0.26, 0.9),
    frame: plain('#6A4222', 0.4, 0.85),
    oldBrass: plain('#94642E', 0.36, 0.88),
    dark: plain('#1E0F07', 0.7),
    night: plain('#141826', 0.2, 0.4),
    quilt: skinned(LOW ? 256 : 1024, LOW ? 256 : 1024, drawQuilt, { rough: 0.62, strength: 3.2, gloss: true, side: THREE.DoubleSide }),
    throw: skinned(small, small, drawThrow, { rough: 0.66, strength: 3, gloss: true, side: THREE.DoubleSide }),
    brocade: skinned(small, small, drawBrocade('#6A3A34', '188,132,76'), { rough: 0.7, strength: 1.8, gloss: true }),
    tawny: skinned(256, 256, drawBrocade('#7A5238', '196,146,90'), { rough: 0.7, strength: 1.8, gloss: true }),
    russet: skinned(small, small, drawBrocade('#66403A', '168,104,70'), { rough: 0.74, strength: 1.6, gloss: true }),
    plum: plain('#5C2430', 0.72),
    rope: skinned(64, 64, drawRope, { rough: 0.6, metal: 0.2, strength: 2.5, side: THREE.DoubleSide }),
    tassel: plain('#C08E46', 0.6, 0.2, THREE.DoubleSide),
    fringe: plain('#C8AC84', 0.9, 0, THREE.DoubleSide),
    litFringe: Object.assign(plain('#B07C3A', 0.8, 0, THREE.DoubleSide), { emissive: new THREE.Color('#8A5220'), emissiveIntensity: 0.9 }),
    shawl: skinned(256, 256, drawLinen, { rough: 0.95, strength: 1.4, side: THREE.DoubleSide, color: '#8E5E54', tile: 0.3 }),
    shawlThread: plain('#8E5444', 0.95, 0, THREE.DoubleSide),
    lilac: new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (pen, w) => { const g = pen.createRadialGradient(w * 0.46, w * 0.4, 0, w / 2, w / 2, w * 0.52); for (const [t, ink] of [[0, '#C4AEE0'], [0.6, '#A88FCB'], [0.9, '#8068A8'], [1, '#4A3868']]) g.addColorStop(t, ink); pen.fillStyle = g; pen.fillRect(0, 0, w, w); }), toneMapped: false }),
    hide: skinned(small, small, drawHide, { rough: 0.5, strength: 2, gloss: true, tile: 0.6 }),
    strap: plain('#4A2A16', 0.55),
    leather: plain('#3E1A12', 0.46),
    oxblood: plain('#4A1C18', 0.34),
    leathers: [plain('#6A2018', 0.55), plain('#5A3A20', 0.55), plain('#28382C', 0.55), plain('#26344A', 0.55)],
    pages: plain('#D8BE92', 0.9),
    script: Object.assign(plain('#FFFFFF', 0.85, 0, THREE.DoubleSide), { emissive: new THREE.Color('#E8CFA4'), emissiveIntensity: 0.16 }),
    china: skinned(small, small, drawChina, { rough: 0.18, strength: 0, tile: 0.34 }),
    pot: plain('#8A5232', 0.6),
    quill: plain('#D8C6A4', 0.8, 0, THREE.DoubleSide),
    rock: plain('#A89684', 0.85, 0, THREE.DoubleSide),
    crystal: Object.assign(plain('#7A3E9A', 0.14, 0.1), { flatShading: true, emissive: new THREE.Color('#3A1450'), emissiveIntensity: 0.6 }),
    ballGlass: plain('#B8C4CC', 0.06, 0.2),
    greenGlass: Object.assign(plain('#2A6A44', 0.2, 0, THREE.DoubleSide), { emissive: new THREE.Color('#1E5A34'), emissiveIntensity: 0.8 }),
    green: { leaf: Object.assign(plain('#42682E', 0.44, 0, THREE.DoubleSide), { vertexColors: true }), stem: plain('#4A5426', 0.8) },
    plaid: skinned(256, 256, drawPlaid, { rough: 0.92, strength: 1, side: THREE.DoubleSide, tile: 0.27 }),
    painted: plain('#FFFFFF', 0.42),
    rug: plain('#FFFFFF', 0.95),
    // The hand-built wingback's, for where the modelled one is not read.
    velvet: plain('#4A5228', 0.85),
    tufted: plain('#4A5228', 0.85),
  };
}

// The open book's pages and the letters: lines of a close hand, a diagram on one leaf.
function drawPages(pen, w, h) {
  pen.fillStyle = '#E2CFA6';
  pen.fillRect(0, 0, w, h);
  for (const s of [0, 1]) {
    const gutter = pen.createLinearGradient(w / 2, 0, s ? w * 0.72 : w * 0.28, 0);
    gutter.addColorStop(0, 'rgba(96,60,26,0.6)');
    gutter.addColorStop(1, 'rgba(96,60,26,0)');
    pen.fillStyle = gutter;
    pen.fillRect(s * (w / 2), 0, w / 2, h);
    pen.fillStyle = 'rgba(52,32,18,0.72)';
    for (let k = 0; k < 24; k += 1) {
      if (s && k > 7 && k < 17) continue;
      let x = s * (w / 2) + w * 0.05;
      const end = s * (w / 2) + w * (0.45 - 0.06 * hash(k * 3 + s));
      while (x < end) { const l = w * (0.008 + 0.022 * hash(x + k * 7)); pen.fillRect(x, h * (0.08 + k * 0.035), l, h * 0.009); x += l + w * 0.007; }
    }
  }
  gallifreyan(pen, w * 0.74, h * 0.5, w * 0.12, 'rgba(110,40,24,0.8)', 3);
}

// The round rug: a claret field of gold flowers inside bands of running scroll. The field is the
// wardrobe carpet's own picture where there is a page to read it (props/carpet.jpg).
function drawRug(picture) {
  return (pen, w) => {
    const c = w / 2;
    const disc = (r, ink) => { pen.fillStyle = ink; pen.beginPath(); pen.arc(c, c, c * r, 0, TAU); pen.fill(); };
    const [wine, night, gold, rust, sand] = ['#5E2E24', '#3E2422', '#7E5834', '#6A3A2E', '#80623E'];
    // Its borders, narrow and many, from the edge in: [out to, ground, how many small figures round it].
    const borders = [[1, night, 0], [0.985, gold, 0], [0.978, wine, 150], [0.935, gold, 0], [0.929, night, 120], [0.855, gold, 0], [0.849, rust, 170], [0.812, gold, 0], [0.806, night, 190], [0.776, gold, 0]];
    borders.forEach(([r, ground, many], b) => {
      disc(r, ground);
      if (!many) return;
      const inner = borders[b + 1][0];
      const mid = ((r + inner) / 2) * c;
      const s = ((r - inner) / 2) * c;
      for (let k = 0; k < many; k += 1) {
        const a = (k / many) * TAU;
        pen.save();
        pen.translate(c + Math.cos(a) * mid, c + Math.sin(a) * mid);
        pen.rotate(a);
        // A small palmette and a leaf by turns, each a few stitches.
        const inks = k % 2 ? [sand, rust, night] : [gold, wine, sand];
        for (const [i, k0] of [0.72, 0.46, 0.2].entries()) { pen.fillStyle = inks[i]; pen.beginPath(); pen.moveTo(-s * k0, 0); pen.lineTo(0, -s * k0 * (k % 2 ? 0.55 : 0.8)); pen.lineTo(s * k0, 0); pen.lineTo(0, s * k0 * (k % 2 ? 0.55 : 0.8)); pen.fill(); }
        pen.restore();
      }
    });
    pen.save();
    pen.beginPath();
    pen.arc(c, c, c * 0.77, 0, TAU);
    pen.clip();
    pen.fillStyle = wine;
    pen.fillRect(0, 0, w, w);
    if (picture) {
      const s = w * 0.2;
      for (let x = -s * 0.5; x < w; x += s) for (let y = -s * 0.5; y < w; y += s) pen.drawImage(picture, x, y, s, s);
      pen.fillStyle = 'rgba(92,52,34,0.34)';
      pen.fillRect(0, 0, w, w);
    } else {
      for (let k = 0; k < 420; k += 1) { pen.fillStyle = [sand, rust, night, gold][k % 4]; pen.beginPath(); pen.ellipse(hash(k * 1.7) * w, hash(k * 2.9) * w, w * 0.012, w * 0.005, hash(k) * TAU, 0, TAU); pen.fill(); }
    }
    // Small stems and buds over it, in the borders' colours.
    pen.lineWidth = w * 0.0016;
    for (let k = 0; k < 900; k += 1) {
      const [x, y, a] = [hash(k * 1.9) * w, hash(k * 3.7) * w, hash(k * 5.3) * TAU];
      const s = w * (0.006 + 0.006 * hash(k * 7.1));
      pen.strokeStyle = k % 3 ? 'rgba(168,128,80,0.6)' : 'rgba(34,24,30,0.7)';
      pen.beginPath();
      pen.arc(x, y, s, a, a + 3.6);
      pen.stroke();
      pen.fillStyle = [sand, night, rust][k % 3];
      pen.fillRect(x + Math.cos(a) * s - w * 0.0014, y + Math.sin(a) * s - w * 0.0014, w * 0.0028, w * 0.0028);
    }
    pen.restore();
    // The pile, trodden: rubbed pale in patches, dark in others, and combed a little at random.
    for (let k = 0; k < 90; k += 1) blot(pen, hash(k * 1.1) * w, hash(k * 2.7) * w, w * (0.03 + 0.09 * hash(k * 4.1)), w * (0.03 + 0.07 * hash(k * 6.1)), k % 2 ? '150,104,74' : '22,10,8', 0.26);
    for (let k = 0; k < 7000; k += 1) { pen.fillStyle = k % 2 ? 'rgba(12,4,6,0.16)' : 'rgba(224,176,126,0.08)'; pen.fillRect(hash(k * 1.3) * w, hash(k * 2.1) * w, 2 + 4 * hash(k * 3.1), 1.5); }
  };
}

// A worn material's light taken in hand after the wear: "light" is run where its lamps' light and its
// reflections have been added up, "out" on the colour it comes to.
function graded(materials, name, light = '', out = '') {
  for (const material of materials) {
    const worn = material.onBeforeCompile;
    const key = material.customProgramCacheKey;
    material.onBeforeCompile = (shader, renderer) => {
      worn.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', (chunk) => chunk + '\n' + light).replace('#include <opaque_fragment>', (chunk) => out + '\n' + chunk);
    };
    material.customProgramCacheKey = () => key.call(material) + name;
  }
}

// Triangles drawn by everything under "object".
function trianglesIn(object) {
  let count = 0;
  object.traverse((child) => { if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3; });
  return Math.round(count);
}

// The library's armchair model in green velvet: its red leather turned to olive pile above its legs by
// its colour, its brass nails left; dull as pile is, but paler where it turns away from the eye.
function velvetOf(material, legs) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vChairY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvChairY = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vChairY;\nfloat velvet;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat hide = dot(diffuseColor.rgb, vec3(0.5, 0.25, 0.25));\nvelvet = smoothstep(' + (legs - 0.01).toFixed(3) + ', ' + (legs + 0.01).toFixed(3) + ', vChairY) * (1.0 - smoothstep(0.45, 0.7, texture2D(metalnessMap, vMetalnessMapUv).b));\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.046, 0.044, 0.017) * (0.22 + 2.5 * pow(clamp(hide * 3.2, 0.0, 1.0), 0.95)), velvet);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, velvet);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - velvet;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat turned = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));\ntotalEmissiveRadiance = velvet * diffuseColor.rgb * (0.05 + 2.4 * turned * turned);');
  };
  material.customProgramCacheKey = () => 'tardis-zero-velvet';
}

// The desk lamp's green glass lit from inside: what is green in its picture glows, brightest low down.
function litGlass(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLampY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLampY = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLampY;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat glass = smoothstep(0.1, 0.35, (diffuseColor.g - diffuseColor.r) / max(diffuseColor.g, 0.001));\ntotalEmissiveRadiance = glass * (vec3(0.1, 0.34, 0.12) + vec3(0.9, 0.7, 0.24) * smoothstep(0.43, 0.32, vLampY)) * 0.9;');
  };
  material.customProgramCacheKey = () => 'tardis-zero-glass';
}

// The modelled wingback and desk lamp (props/) in place of their hand-built stand-ins once their files
// are read, and the rug's picture. The scene's "ready" waits for them, and its count of the room's
// triangles is put right as each comes. A file that cannot be read leaves its stand-in.
const ARMCHAIR = 0.93;                              // the model's size in this room, of the library's own
function furnish(scene, stands, mats) {
  const swap = (name, stood, dress) => loadProp(name).then((prop) => {
    const material = prop.material.clone();         // the library's copy stays as it is
    const was = trianglesIn(stood);
    const mesh = placed(prop, [dress(prop, material)], material);
    material.envMap = lampsRound();
    material.needsUpdate = true;
    mesh.name = 'tardis-zero-' + name;
    stood.children.slice().forEach((child) => { child.removeFromParent(); child.geometry?.dispose(); });
    stood.add(mesh);
    const spent = scene?.userData?.spent;
    if (spent && spent.zero !== undefined) spent.zero += trianglesIn(mesh) - was;
  }).catch((error) => console.warn('zero: the ' + name + ' stays hand-built: ' + error.message));
  const frame = (turn, k, y = 0) => new THREE.Matrix4().compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(k, k, k));
  const ready = Promise.all([
    swap('armchair', stands.chair, (prop, material) => {
      velvetOf(material, prop.box.min.y + 0.17);
      material.metalness = 0.6;
      material.envMapIntensity = 0.7;
      return frame(prop.turn + Math.PI, ARMCHAIR);
    }),
    swap('lamp', stands.lamp, (prop, material) => {
      litGlass(material);
      material.metalness = 0.9;
      material.envMapIntensity = 1;
      return frame(0.5, 0.96);
    }),
    loadPicture('carpet.jpg').then((picture) => {
      if (!picture || !page()) return;
      mats.rug.map = mats.rug.emissiveMap = canvasTex(1024, 1024, drawRug(picture));
      mats.rug.emissive.set('#FFE0C8');
      mats.rug.emissiveIntensity = 0.75;
      mats.rug.needsUpdate = true;
    }).catch((error) => console.warn('zero: the rug stays painted: ' + error.message)),
  ]);
  if (scene) scene.userData.ready = Promise.all([scene.userData.ready, ready]);
}

export function build({ scene, zones }) {
  const room = zones.zero;
  const mats = materials();
  mats.script.map = canvasTex(512, 320, drawPages);
  mats.rug.map = canvasTex(LOW ? 512 : 1024, LOW ? 512 : 1024, drawRug(null));
  const pile = crew(room);
  const stands = {};
  const wall = drum(room, mats.plaster);
  roundels(pile, mats);
  floors(room, mats);
  const eye = dome(room, pile, mats);
  window_(room, pile, mats);
  bedside(room, pile, mats);
  teaTable(room, pile, mats);
  pictures(room, pile, mats);
  pile.done();
  bookcase(room, mats);
  trunk(room, mats);
  desk(room, mats, stands);
  wingback(room, mats, stands);
  bed(room, mats);
  // Worn a little and filled, and mirroring the room: each surface as much as its polish; at the lowest
  // graphics level none of it.
  const worn = (list, how = {}) => { for (const material of list) wear(material, { ship: SHIP, room: SHIP, ahead: 0, tint: '#FFF0E4', dirt: '#3A2A20', scale: 2, grime: 0.2, chips: 0, relief: 0.12, spread: 0.2, contrast: 1.1, mirror: 0.6, low: 0, ...how }); };
  worn([mats.bronze, mats.gilt, mats.brass, mats.oldBrass, mats.frame, mats.rim], { mirror: 0.85, relief: 0.05, grime: 0.3 });
  worn([mats.walnut, mats.shelfWood, mats.leather, mats.oxblood, mats.hide, mats.strap, mats.night, ...mats.leathers], { mirror: 0.6 });
  worn([mats.books, mats.painted, mats.china, mats.pot, mats.ballGlass, mats.crystal, mats.green.leaf], { mirror: 0.42, relief: 0 });
  worn([mats.drape, mats.quilt, mats.throw, mats.linen, mats.blanket, mats.brocade, mats.tawny, mats.russet, mats.plum, mats.rope, mats.tassel, mats.fringe, mats.shawl, mats.shawlThread, mats.plaid, mats.velvet, mats.tufted, mats.rug, mats.pages, mats.script], { mirror: 0.32, relief: 0, grime: 0.1 });
  worn([mats.plaster], { mirror: 0.16, grime: 0.12, relief: 0, low: 0.25, under: 0.5 });
  worn([mats.dome], { mirror: 0.2, grime: 0.1, relief: 0 });
  worn([mats.stone, mats.inlay], { mirror: 0.32, grime: 0.12, relief: 0.05 });
  cheaperLamps(room);
  // The wall and the dome are lit by what is painted on them, the lamps only finding their relief; the
  // stone takes no lamp's hard glint; wood does not turn to glass at a low look; and bronze stays dark but
  // where a lamp strikes it, darkest where it turns away.
  // Shade painted on them is shade from every light, and dark things keep a little grey in them.
  const kept = '\n#ifdef USE_LIGHTMAP\nfloat kept = mix(0.2, 1.0, smoothstep(0.0, 0.05, dot(texture2D(lightMap, vLightMapUv).rgb, vec3(0.3, 0.55, 0.15)))); reflectedLight.directDiffuse *= kept; reflectedLight.indirectDiffuse *= kept; reflectedLight.directSpecular *= kept; reflectedLight.indirectSpecular *= kept;\n#endif\n';
  const soft = (k) => 'float grey = dot(outgoingLight, vec3(0.32, 0.53, 0.15)); outgoingLight = mix(grey * vec3(1.1, 0.98, 0.84), outgoingLight, ' + k.toFixed(2) + ');';
  // What is painted on them falls on that relief too, from a little above and to one side.
  const carve = (k) => LOW ? '' : ' reflectedLight.indirectDiffuse *= clamp(1.0 + ' + k.toFixed(1) + ' * dot(normal - nonPerturbedNormal, (viewMatrix * vec4(0.55, 0.65, 0.5, 0.0)).xyz), 0.25, 2.2);';
  for (const [shell, k, keep] of [[mats.plaster, 1.6, 0.88], [mats.dome, 2.6, 0.84]]) graded([shell], '-shell' + k, carve(k) + 'reflectedLight.directDiffuse *= 0.22; reflectedLight.directSpecular *= 0.15; reflectedLight.indirectSpecular *= 0.3;' + kept, soft(keep));
  graded([mats.stone, mats.inlay], '-stone', carve(2.2) + 'reflectedLight.directDiffuse *= 0.45; reflectedLight.directSpecular *= 0.008; reflectedLight.indirectSpecular *= 0.7;' + kept, soft(0.84));
  const face = 'float face = saturate(dot(geometryNormal, geometryViewDir));';
  graded([mats.walnut, mats.shelfWood], '-wood', face + ' float low = smoothstep(0.02, 0.45, face); reflectedLight.directSpecular = min(reflectedLight.directSpecular * low, vec3(0.5)) * vec3(0.55, 0.31, 0.17); reflectedLight.indirectSpecular *= low * vec3(0.55, 0.31, 0.17);', soft(0.88));
  // Each keeps one narrow gold glint along its length, on the side it turns to the lamps above, broken where
  // the metal is worn dull. On a bent tube the glint is found across it: "along" is the way its drawing runs.
  const gold = ` vec3 half2 = normalize(geometryViewDir + 0.8 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float rub = 1.0;
    #ifdef USE_MAP
    vec3 along = dFdx(vViewPosition) * dFdy(vMapUv.x) - dFdy(vViewPosition) * dFdx(vMapUv.x);
    float run = dot(along, along);
    if (run > 1e-14) { along /= sqrt(run); half2 -= along * dot(half2, along); half2 /= max(0.2, length(half2)); }
    rub = smoothstep(0.05, 0.17, dot(diffuseColor.rgb, vec3(0.34)));
    #endif
    float glint = pow(saturate(dot(geometryNormal, half2)), 36.0) * (0.12 + 0.88 * rub);`;
  graded([mats.bronze, mats.frame, mats.oldBrass, mats.rim], '-bronze', '', face + gold + ' outgoingLight = min(outgoingLight, vec3(0.34, 0.165, 0.062)) * mix(0.18, 1.0, smoothstep(0.05, 0.7, face)) + glint * vec3(1.05, 0.52, 0.13);');
  // No cloth turns to foil at a low look: its sheen is warm, small, and gone toward the edge.
  graded([mats.drape, mats.quilt, mats.throw, mats.linen, mats.blanket, mats.brocade, mats.tawny, mats.russet, mats.plum, mats.shawl, mats.plaid], '-cloth', face + ' vec3 silk = vec3(0.5, 0.34, 0.2) * smoothstep(0.15, 0.75, face); reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.3)) * silk; reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(0.25)) * silk;');
  const leaves = doors(room, mats);
  const zero = field(room, mats);
  const gleams = sheen(room);

  const sky = new THREE.PointLight('#FFE2CC', SKY, 13, 1);
  sky.position.set(CX, LEVEL + 3.6, CZ);
  room.add(sky);
  for (const [spot, strength, far] of [[BEDLAMP, 3.0, 5.5], [TABLELAMP, 3.0, 5.5], [DESKLAMP, 1.3, 3.4]]) {
    const lamp = new THREE.PointLight('#FFC18C', strength, far, 1.2);
    lamp.position.set(...spot);
    room.add(lamp);
  }
  // What the metals mirror is made afresh the first time the wall is truly drawn: three may have made it
  // while the room was only being got ready, when a page that skips its unseen frames (tests/rig/clock.mjs)
  // draws nothing into it, and it would stay black.
  let mirrored = false;
  wall.onBeforeRender = () => {
    if (mirrored) return;
    mirrored = true;
    lamped?.dispose();
  };
  // The room's shade in its creases and corners, on all but what is thinner or closer-folded than its
  // cells (the curtains' folds are shaded in their own drawing, the dome, wall, floor and metals by
  // their light), baked from its own surfaces but for the doors' leaves, the turning oculus and what
  // floats in the field.
  const open = new Set([mats.hide, mats.quilt, mats.plaid, mats.shawl, mats.shawlThread, mats.drape, mats.dome, mats.bronze, mats.rim, mats.brass, mats.oldBrass, mats.gilt, mats.rope, mats.tassel, mats.green.leaf, mats.fringe, mats.quill, mats.frame, mats.plaster, mats.stone, mats.inlay]);
  occlude(room, { skip: [...leaves, eye, zero.ring, zero.tube, ...gleams, ...zero.things], cell: 0.08, only: (mesh) => !open.has(mesh.material) });
  cheaperLamps(room);
  // By the bed a glade under glass, for a night light.
  const now = { value: 0 };
  glade(room, [anchors.fobwatch.at[0] - 0.09, anchors.fobwatch.at[1], anchors.fobwatch.at[2] - 0.13], now);
  if (!LOW) furnish(scene, stands, mats);
  return { now, eye, leaves, open: 0, lift: 0, ...zero, sky, base: sky.color.clone(), shell: [mats.plaster, mats.dome, mats.stone, mats.inlay].map((material) => ({ material, colour: material.color.clone(), shine: material.lightMapIntensity })) };
}

// The oculus turns, the field breathes, the things in it drift and turn, and the doors slide
// apart while the owner is near them. Walking into the field lifts the owner (the plan's floor
// rises there); the ring brightens as they rise and the things in it gather round their eyes.
// The light from the oculus goes red with each stroke of the cloister bell.
const RED = new THREE.Color('#FF2A18');
const SKY = 1.35;                                    // the oculus light's strength
const TOLL = new THREE.Color();
export function idle(t, parts, drive = {}) {
  if (!parts?.things) return;
  parts.now.value = t;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.sky.color.copy(parts.base).lerp(RED, bell);
  parts.sky.intensity = SKY * (1 + 0.8 * bell);
  // Most of the shell's light is painted on it, so the shell itself reddens with the stroke.
  parts.shell.forEach(({ material, colour, shine }) => {
    material.color.copy(colour).multiply(TOLL.setRGB(1, 1 - 0.78 * bell, 1 - 0.8 * bell));
    material.lightMapIntensity = shine * (1 + 0.7 * bell);
  });
  parts.eye.rotation.y = t * 0.03;
  const breath = 0.5 + 0.5 * Math.sin(t * 0.7);
  const feet = drive.feet;
  const inField = feet && Math.hypot(feet.x - CX, feet.z - CZ) < FIELD;
  const rise = inField ? Math.min(1, Math.max(0, (feet.y - LEVEL) / ZERO.lift)) : 0;
  parts.ring.material.opacity = Math.min(1, 0.4 + 0.3 * breath + 0.3 * parts.lift + 0.6 * rise);
  parts.pool.material.opacity = 0.03 + 0.03 * breath + 0.12 * parts.lift + 0.2 * rise;
  parts.ring.scale.setScalar(1 + 0.04 * rise * Math.sin(t * 2.1));
  parts.things.forEach((thing, i) => {
    const { y, spin, x, z } = thing.userData;
    // To and fro on its own side, so none hangs between the door and the window.
    const swirl = 0.3 * Math.sin(t * 0.09 + i * 2.3);
    let px = CX + x * Math.cos(swirl) - z * Math.sin(swirl);
    let py = LEVEL + y + 0.07 * Math.sin(t * 0.5 + i * 1.7) + 0.5 * parts.lift;
    let pz = CZ + x * Math.sin(swirl) + z * Math.cos(swirl);
    if (rise > 0) {
      // Round the owner's head, slowly circling, each at its own height.
      const k = rise * rise * (3 - 2 * rise);
      const a = t * 0.25 + (i * TAU) / parts.things.length;
      const r = 0.55 + 0.1 * (i % 2);
      px += (feet.x + Math.sin(a) * r - px) * k;
      py += (feet.y + 1.45 + 0.25 * Math.sin(i * 2.1) + 0.04 * Math.sin(t * 0.9 + i) - py) * k;
      pz += (feet.z + Math.cos(a) * r - pz) * k;
    }
    thing.position.set(px, py, pz);
    thing.rotation.set(0.3 * Math.sin(t * 0.21 + i), t * spin * 3, 0.25 * Math.sin(t * 0.17 + i * 2));
  });
  const near = feet && Math.hypot(feet.x - CX, feet.z - (CZ + R)) < 3.0;
  const step = Math.min(0.1, Math.max(0, t - (parts.last ?? t)));
  parts.last = t;
  parts.open = near ? Math.min(1, parts.open + step * 1.6) : Math.max(0, parts.open - step);
  slide(parts.leaves, parts.open);
}

// A touch on the ring lifts everything in the field a little higher for a while.
export const controls = [{
  id: 'zero-field',
  part: 'zero-field',
  kind: 'field',
  label: 'Zero field',
  seconds: 6,
  move(p, parts) {
    if (parts) parts.lift = Math.sin(p * Math.PI);
  },
}];
