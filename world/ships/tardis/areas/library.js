// The library: three storeys of books round the walls, galleried, under a coffered barrel vault
// set with glowing roundels, and a great brass chandelier hung from its crown. The lowest gallery is
// walked, up a stair and past a rolling ladder, to a reading stand in its far corner; a spiral stair
// climbs past it to the storey over it. Three stacks run down the aisle to the swimming pool; the
// long reading table has its green lamps, a globe of Gallifrey and an orrery on a rug; an arch in
// the east wall opens on a further aisle of books under its own lamps; two armchairs sit at the fire
// under a painting of Gallifrey in the north wall; and the Encyclopedia Gallifreya stands in its jars
// by the door. Its surfaces are worn and shaded with the ship kit's wear (storyboard/shipkit.js).
import { THREE, std, basic, canvasTex, sign, glow, text, fitFont } from '../../../../storyboard/rig.js';
import { TAU, FACE, heap, gallifreyan, drawRoundels } from '../kit.js';
import { LEVEL, LIBRARY, AREAS, DOORWAYS, SHELFSTAIR, STACKS, TABLE, SHELFLADDER, HEARTH, FAR, SPIRAL, tollAt } from '../plan.js';
import { wear, cheaperLamps, occlude, palette } from '../../../../storyboard/shipkit.js';
import { pools, LOW } from './glowing.js';
import { loadProp, loadPicture, placed } from '../props/props.js';

const [CX, CZ] = LIBRARY.at;
const X0 = CX - LIBRARY.half[0];                    // the west wall, with the door from the corridor
const X1 = CX + LIBRARY.half[0];                    // the east wall, with the fire
const Z0 = CZ - LIBRARY.half[1];                    // the south wall, with the arch to the pool
const Z1 = CZ + LIBRARY.half[1];                    // the north wall
const DECK = LIBRARY.deck;                          // the gallery's floor
const DECK2 = DECK + 2.8;                           // the storey over it, seen and not walked
const TOP = DECK2 + 2.6;                            // the walls' top, where the vault springs from them
const RISE = 2.0;                                   // how far the vault's crown stands over its springing
const LEDGE = LIBRARY.ledge;                        // how far the gallery reaches out from the walls
const DEEP = LIBRARY.deep;                          // how deep the shelves are
const BAY = 0.95;                                   // the widest a bay of shelves is
const AREA = AREAS.find((entry) => entry.id === 'library');
const DOOR = DOORWAYS.find((entry) => entry.id === 'library').at;  // the way in from the east corridor
const ARCH = DOORWAYS.find((entry) => entry.id === 'pool').at;     // the way through to the pool
const BOARD = LEVEL + 0.85;                         // the reading table's top, where the journal lies
const FIRE = [HEARTH.x, Z1];                        // the fireplace, in the north wall east of the table
const ENTRY = LIBRARY.entry;                        // the arch in from the corridor: half its width, where its round head starts
export const PASS = LIBRARY.pass;                   // the arch through to the pool
const CUBE = new THREE.BoxGeometry(1, 1, 1);
// The lit front edge of every shelf board.
const faces = (...keep) => {                         // a unit box of only the faces named: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z
  const flat = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) out.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap((f) => [...flat.attributes[name].array.slice(f * 6 * size, (f + 1) * 6 * size)]), size));
  return out;
};
const SHELF = faces(2, 3, 4);                       // a shelf board as it is seen, without its back and ends
const UPRIGHT = faces(0, 1, 4);                     // an upright between two bays, the same
const UPENDED = faces(0, 1, 2, 3, 4, 5);            // a whole box whose grain runs up it
const UNDER = faces(3);                             // only the underside
const LIP = faces(4);                               // only the front
for (const shape of [UPRIGHT, UPENDED]) turnGrain(shape);
function turnGrain(shape) {                         // the picture on it a quarter turned, so the wood's grain runs up
  const uv = shape.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i), uv.getX(i));
  return shape;
}
const EDGE = std('#A8743E', { rough: 0.4, emissive: '#5A3418', ei: 0.4 });
const POST = new THREE.CylinderGeometry(1, 1, 1, 8);
const BALL = new THREE.SphereGeometry(1, 8, 6);
const SLIM = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);                // a slim baluster, open at its ends
const turnedOn = (points, sides) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const VASE = turnedOn([[0.02, 0], [0.011, 0.07], [0.027, 0.25], [0.011, 0.47], [0.02, 0.74]], 5);   // a turned brass baluster, 74 cm tall
const NEWEL = turnedOn([[0.05, 0.2], [0.034, 0.26], [0.055, 0.42], [0.03, 0.72], [0.05, 0.8], [0.05, 0.98]], 6);   // a turned post between them, on a square foot
const DISC = new THREE.CircleGeometry(1, 16);                        // a round lamp's face, facing +z
const OCTAGON = turnedOn([[1.16, 0], [1, 0.16], [0.84, 0]], 8).rotateX(Math.PI / 2);              // an octagon of moulding round it
const ROUND = turnedOn([[1.14, 0], [1, 0.13], [0.86, 0]], 18).rotateX(Math.PI / 2);               // a round coffer's stepped ring
const BALUSTERS = 1.1;
// The crest over a stack's end: a half disc standing on the cornice, facing +z.
const CREST = new THREE.ExtrudeGeometry(new THREE.Shape().absarc(0, 0, 1, 0, Math.PI, false), { depth: 0.04, bevelEnabled: false, curveSegments: 10 });
// A turned half-column 2.5 m tall at its unit height, on a stack's end.
const BALUSTER = new THREE.LatheGeometry([[0.001, 0], [0.05, 0], [0.05, 0.08], [0.035, 0.12], [0.045, 0.3], [0.03, 0.6], [0.032, 1.9], [0.045, 2.2], [0.035, 2.3], [0.05, 2.42], [0.05, 2.5], [0.001, 2.5]].map(([r, y]) => new THREE.Vector2(r, y)), 8, -Math.PI / 2, Math.PI);
// A tread of the spiral stair: a thin wedge from the newel out to 1 along +z, an eleventh of a turn wide.
const WEDGE = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false, -Math.PI / 14 - 0.02, Math.PI / 7 + 0.04);
// A sconce's glowing shade, wider at its foot.
const SHADE = new THREE.CylinderGeometry(0.045, 0.075, 0.11, 8, 1, true);                                               // metres of balustrade the pierced brass's picture holds
const up = new THREE.Vector3(0, 1, 0);
const SHIP = 'tardis-library';                      // the wear's own fill and programs for this room (storyboard/wear)
const CHANDELIER = [CX + 3.2, CZ + 2.2];
const LANDED = [AREA.spawn.at[0], AREA.spawn.at[2]];   // where the owner lands, which the armchairs turn to
// The reading table's chairs in the table's own frame (x along it, z across): x, z and the turn
// each faces; two pushed back from each long side, as the target's.
const CHAIRS = [[-0.85, TABLE.half[1] + 0.2, Math.PI], [0.75, TABLE.half[1] + 0.1, Math.PI], [-0.6, -(TABLE.half[1] + 0.12), 0], [1.0, -(TABLE.half[1] + 0.22), 0]];
// Its piles of books, in the same frame: x, z, how many books and whether all red (the one under
// the lost play's cover), as the target's: the tall stack by the globe, two lower ones across.
const PILES = [[-1.05, 0.32, 4, true], [0.75, -0.5, 2, false], [-1.2, -0.45, 3, false]];
// The armchairs: the fireside pair either side of the hearth and the one beside the further
// aisle's arch, each turned to the landing (plan.js blocks each at r 0.65 and the clearance).
const ARMCHAIRS = [[HEARTH.x - 1.2, LIBRARY.at[1] + LIBRARY.half[1] - 1.9], [HEARTH.x + 1.2, LIBRARY.at[1] + LIBRARY.half[1] - 1.9], [CX + 6.4, CZ + 0.6]].map(([x, z]) => [x, z, Math.atan2(LANDED[0] - x, LANDED[1] - z)]);
const RUG = [3.1, 2.08];                            // half the rug's length and width: a metre past the table's ends and 1.3 m past its sides, as the rug picture's own shape            // where the great chandelier hangs, over the reading table
const LONG = 18;                                    // how far the further aisle runs on past the east wall
const WIDE = 1.35;                                  // half the aisle's width between its shelves

///////////////
// Chance that is the same every time
///////////////

export function dice(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let k = Math.imul(s ^ (s >>> 15), 1 | s);
    k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k;
    return ((k ^ (k >>> 14)) >>> 0) / 4294967296;
  };
}

///////////////
// Drawing
///////////////

// Every shelf of books in the room is a stretch of this one picture: 12 rows of spines, each 4 m
// of shelf, in sets and odd volumes, with a gap here and there where one leans or a few lie flat.
const ATLAS = { across: 4, rows: 12 };
// Leather in red, green, blue and tan, a few darker, as the target's shelves read lit.
// Old leather, mostly dark: oxblood, forest green, navy, tan and brown, a few parchment.
// None as dark as the shelf's back, so every book reads against it.
const BINDINGS = ['#6A2219', '#5E1E16', '#763828', '#5A2420', '#2E4A36', '#2A4232', '#365040', '#2C3854', '#324262', '#2A3A56', '#7A5A38', '#8A6840', '#6E4E30', '#5E4028', '#5A3A24', '#4E3426', '#5A3430', '#4E5232', '#6A4028', '#364658', '#A8946E', '#9A8460'];

// Each spine is rounded, darker at both its joints. `lit` draws it for the light it gives back:
// the leather held down and the gilt bright, so the titles gleam out of the shelves.
function spine(pen, x, base, wide, tall, color, rand, lit = false) {
  const top = base - tall;
  pen.fillStyle = color;
  pen.fillRect(x, top, wide, tall);
  const round = pen.createLinearGradient(x, 0, x + wide, 0);
  round.addColorStop(0, 'rgba(0,0,0,0.72)');
  round.addColorStop(0.2, 'rgba(0,0,0,0.16)');
  round.addColorStop(0.36, 'rgba(255,226,180,0.26)');
  round.addColorStop(0.52, 'rgba(255,226,180,0.05)');
  round.addColorStop(0.78, 'rgba(0,0,0,0.26)');
  round.addColorStop(1, 'rgba(0,0,0,0.78)');
  pen.fillStyle = round;
  pen.fillRect(x, top, wide, tall);
  if (lit) {
    pen.fillStyle = 'rgba(0,0,0,0.3)';
    pen.fillRect(x, top, wide, tall);
  }
  const gilt = rand() < 0.88;
  if (gilt) {
    pen.fillStyle = rand() < 0.7 ? 'rgba(200,160,80,0.85)' : 'rgba(224,208,160,0.7)';
    const bands = rand() < 0.5 ? [0.06, 0.92] : [0.05, 0.08, 0.11, 0.86, 0.89, 0.92];
    if (lit) pen.fillStyle = '#FFCB6A';
    for (const at of bands) pen.fillRect(x + wide * 0.1, top + tall * at, wide * 0.8, Math.max(1, tall * 0.014));
  }
  const label = rand();
  if (label < 0.22) {
    pen.fillStyle = ['rgba(10,6,2,0.65)', 'rgba(110,26,18,0.8)', 'rgba(20,50,30,0.8)'][Math.floor(rand() * 3)];
    const at = 0.15 + rand() * 0.12;
    pen.fillRect(x + wide * 0.12, top + tall * at, wide * 0.76, tall * (0.1 + rand() * 0.08));
    pen.fillStyle = lit ? '#FFCB6A' : 'rgba(216,176,96,0.8)';
    pen.fillRect(x + wide * 0.3, top + tall * (at + 0.03), wide * 0.4, Math.max(1, tall * 0.01));
  } else if (label < 0.85) {
    pen.fillStyle = lit ? '#FFC45C' : 'rgba(216,176,96,0.7)';
    const at = 0.18 + rand() * 0.2;
    const lines = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < lines; k += 1) pen.fillRect(x + wide * 0.3, top + tall * (at + k * 0.035), wide * 0.4, Math.max(1, tall * 0.008));
  }
  pen.fillStyle = 'rgba(0,0,0,0.5)';
  pen.fillRect(x + wide - 1, top, 1, tall);
}

export function drawBooks(pen, w, h, lit = false) {
  const rand = dice(40);
  const row = h / ATLAS.rows;
  const ppm = w / ATLAS.across;
  for (let r = 0; r < ATLAS.rows; r += 1) {
    const y0 = r * row;
    const base = y0 + row;
    const back = pen.createLinearGradient(0, y0, 0, base);
    back.addColorStop(0, '#120A05');
    back.addColorStop(0.6, '#24160C');
    back.addColorStop(1, '#3A2414');
    pen.fillStyle = back;
    pen.fillRect(0, y0, w, row);
    let x = rand() * 8;
    while (x < w) {
      const kind = rand();
      if (kind < 0.01) {
        // A narrow gap, and the book beside it leaning into it.
        const gap = (0.025 + rand() * 0.025) * ppm;
        const wide = (0.03 + rand() * 0.02) * ppm;
        const tall = (0.84 + rand() * 0.1) * row;
        pen.save();
        pen.translate(x + 2, base);
        pen.rotate(0.3 + rand() * 0.25);
        spine(pen, 0, 0, wide, tall, BINDINGS[Math.floor(rand() * BINDINGS.length)], rand, lit);
        pen.restore();
        x += gap + wide;
        continue;
      }
      if (kind < 0.022) {
        // A few lying flat, one on another, stacked most of the way up.
        const long = (0.16 + rand() * 0.06) * ppm;
        let y = base;
        for (let k = 0, count = 5 + Math.floor(rand() * 4); k < count && y - base > -row * 0.86; k += 1) {
          const thick = (0.025 + rand() * 0.03) * ppm;
          const shift = (rand() - 0.5) * 0.03 * ppm;
          pen.fillStyle = BINDINGS[Math.floor(rand() * BINDINGS.length)];
          pen.fillRect(x + shift, y - thick, long, thick);
          pen.fillStyle = 'rgba(232,220,190,0.85)';
          pen.fillRect(x + shift + long * 0.02, y - thick * 0.82, long * 0.03, thick * 0.64);
          pen.fillStyle = 'rgba(0,0,0,0.4)';
          pen.fillRect(x + shift, y - 1, long, 1);
          y -= thick;
        }
        x += long + 4;
        continue;
      }
      // Mixed book by book, now and then a pair or three of a set, shoulder to shoulder; heights
      // varying by a sixth, most standing near the shelf above.
      const set = rand() < 0.15 ? 2 + Math.floor(rand() * 2) : 1;
      const color = BINDINGS[Math.floor(rand() * BINDINGS.length)];
      const tall = (0.74 + rand() * 0.24) * row * 0.97;
      const wide = (0.022 + rand() * 0.024) * ppm;
      for (let k = 0; k < set && x < w; k += 1) {
        const lift = set > 1 ? 0 : (rand() - 0.5) * row * 0.04;
        spine(pen, x, base, wide, Math.min(row * 0.96, tall + lift), color, rand, lit);
        x += wide;
      }
    }
    // The shade of the board over them, deep behind the short ones.
    const under = pen.createLinearGradient(0, y0, 0, y0 + row * 0.4);
    under.addColorStop(0, 'rgba(6,2,0,0.8)');
    under.addColorStop(0.45, 'rgba(6,2,0,0.28)');
    under.addColorStop(1, 'rgba(6,2,0,0)');
    pen.fillStyle = under;
    pen.fillRect(0, y0, w, row * 0.4);
  }
}

// Oak boards, each a little different, laid in courses with their ends staggered.
// Buttoned oxblood leather: diamonds pulled in to a button at each crossing, each catching the
// light along its top.
function drawButtoned(pen, w, h) {
  pen.fillStyle = '#4A140E';
  pen.fillRect(0, 0, w, h);
  const n = 4;
  const c = w / n;
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n * 2; j += 1) {
      const [x, y] = [i * c + (j % 2) * c / 2, (j * c) / 2];
      const swell = pen.createRadialGradient(x, y - c * 0.12, 0, x, y, c * 0.5);
      swell.addColorStop(0, '#7A2A20');
      swell.addColorStop(1, '#3A0E0A');
      pen.fillStyle = swell;
      pen.beginPath();
      pen.moveTo(x, y - c / 2);
      pen.lineTo(x + c / 2, y);
      pen.lineTo(x, y + c / 2);
      pen.lineTo(x - c / 2, y);
      pen.fill();
    }
  }
  pen.fillStyle = '#2A0806';
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n * 2; j += 1) {
      pen.beginPath();
      pen.arc(i * c + ((j + 1) % 2) * c / 2, (j * c) / 2, c * 0.05, 0, TAU);
      pen.fill();
    }
  }
}

function drawBoards(pen, w, h) {
  const rand = dice(11);
  const course = h / 10;
  for (let r = 0; r < 10; r += 1) {
    let x = -rand() * w * 0.5;
    while (x < w) {
      const long = w * (0.3 + rand() * 0.4);
      const tone = 24 + Math.floor(rand() * 44);
      const draw = (at) => {
        // Dark polished boards, each a little redder or browner (the target), some much lighter
        // than their neighbours, with a darker streaked grain.
        pen.fillStyle = `rgb(${tone + 28}, ${Math.floor(tone * 0.84)}, ${Math.floor(tone * 0.46)})`;
        pen.fillRect(at, r * course, long, course);
        pen.lineWidth = 2;
        for (let g = 0; g < 12; g += 1) {
          const y = r * course + course * (0.08 + rand() * 0.84);
          pen.strokeStyle = rand() < 0.3 ? `rgba(150,90,44,${0.1 + rand() * 0.12})` : `rgba(16,6,2,${0.18 + rand() * 0.2})`;
          pen.beginPath();
          pen.moveTo(at, y);
          pen.bezierCurveTo(at + long * 0.3, y + (rand() - 0.5) * 8, at + long * 0.7, y + (rand() - 0.5) * 8, at + long, y);
          pen.stroke();
        }
        pen.fillStyle = 'rgba(10,4,1,0.95)';
        pen.fillRect(at, r * course, 6, course);
      };
      draw(x);
      if (x + long > w) draw(x - w);
      x += long;
    }
    pen.fillStyle = 'rgba(10,4,1,0.95)';
    pen.fillRect(0, r * course, w, 7);
    // Each board's eased edges: the lamps caught along the one, the other falling away.
    pen.fillStyle = 'rgba(214,140,78,0.34)';
    pen.fillRect(0, r * course + 7, w, 3);
    pen.fillStyle = 'rgba(10,4,1,0.4)';
    pen.fillRect(0, (r + 1) * course - 5, w, 5);
  }
}

// A rug in deep red and blue with a gold Gallifreyan seal for its medallion.
function drawRug(pen, w, h) {
  pen.fillStyle = '#1C2440';
  pen.fillRect(0, 0, w, h);
  const band = (inset, color) => {
    pen.fillStyle = color;
    pen.fillRect(inset, inset, w - inset * 2, h - inset * 2);
  };
  band(w * 0.03, '#C89A50');
  band(w * 0.045, '#5A1418');
  band(w * 0.11, '#C89A50');
  band(w * 0.12, '#7A1E1A');
  pen.strokeStyle = '#D8B070';
  pen.lineWidth = 3;
  for (let k = 0; k < 18; k += 1) {
    const y = w * 0.08 + (k / 17) * (h - w * 0.16);
    for (const x of [w * 0.077, w * 0.923]) {
      pen.beginPath();
      pen.moveTo(x - 6, y);
      pen.lineTo(x, y - 8);
      pen.lineTo(x + 6, y);
      pen.lineTo(x, y + 8);
      pen.closePath();
      pen.stroke();
    }
  }
  pen.fillStyle = '#1C2440';
  pen.beginPath();
  pen.ellipse(w / 2, h / 2, w * 0.3, h * 0.24, 0, 0, TAU);
  pen.fill();
  gallifreyan(pen, w / 2, h / 2, w * 0.24, '#D8B070', 3);
  pen.fillStyle = 'rgba(20,10,10,0.18)';
  for (let k = 0; k < 400; k += 1) pen.fillRect((k * 97) % w, (k * 61) % h, 2, 2);
}

// The rug under the reading table: a worn oriental in dusty blue, rust and cream small figures on
// a faded madder ground, in a dark border; low in contrast, as an old one is.
function drawPersian(pen, w, h) {
  const rand = dice(31);
  pen.fillStyle = '#56362E';
  pen.fillRect(0, 0, w, h);
  const band = (inset, color) => {
    pen.fillStyle = color;
    pen.fillRect(inset, inset, w - inset * 2, h - inset * 2);
  };
  band(w * 0.015, '#2E201C');
  band(w * 0.035, '#5A2A22');
  band(w * 0.045, '#3A2420');
  band(w * 0.115, '#5A2A22');
  band(w * 0.128, '#4E2620');
  // Guard stripes of tiny alternating dashes, and in the wide navy border a running vine
  // carrying small flowers and leaves, as close set as the field.
  const round = (inset, step, draw) => {
    for (let t = 0; t < 2 * (w + h - 4 * inset); t += step) {
      const L1 = w - 2 * inset, L2 = h - 2 * inset;
      const [x, y, along] = t < L1 ? [inset + t, inset, 0] : t < L1 + L2 ? [w - inset, inset + t - L1, 1] : t < 2 * L1 + L2 ? [w - inset - (t - L1 - L2), h - inset, 0] : [inset, h - inset - (t - 2 * L1 - L2), 1];
      draw(x, y, along, Math.floor(t / step));
    }
  };
  for (const inset of [w * 0.04, w * 0.121]) {
    round(inset, w * 0.012, (x, y, along, k) => {
      pen.fillStyle = k % 2 ? '#7A5E48' : '#5A3A2C';
      pen.fillRect(x - w * 0.004, y - w * 0.004, w * 0.008, w * 0.008);
    });
  }
  const mid = w * 0.08;
  const swing = w * 0.018;
  round(mid, w * 0.006, (x, y, along, k) => {
    const s = Math.sin((k * w * 0.006 * TAU) / (w * 0.07)) * swing;
    pen.fillStyle = '#8A5A3A';
    pen.fillRect(x + (along ? s : 0) - 2, y + (along ? 0 : s) - 2, 4, 4);
  });
  round(mid, w * 0.035, (x, y, along, k) => {
    const s = (k % 2 ? 1 : -1) * swing * 0.9;
    const [fx, fy] = [x + (along ? s : 0), y + (along ? 0 : s)];
    pen.fillStyle = k % 2 ? '#8A6A50' : '#7A3A28';
    for (let q = 0; q < 6; q += 1) {
      pen.beginPath();
      pen.ellipse(fx + Math.cos((q * TAU) / 6) * w * 0.007, fy + Math.sin((q * TAU) / 6) * w * 0.007, w * 0.006, w * 0.0035, (q * TAU) / 6, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = '#2E201C';
    pen.beginPath();
    pen.arc(fx, fy, w * 0.0035, 0, TAU);
    pen.fill();
    pen.fillStyle = '#5A5638';
    const [lx, ly] = [x - (along ? s : 0) * 0.6, y - (along ? 0 : s) * 0.6];
    pen.beginPath();
    pen.ellipse(lx, ly, w * 0.009, w * 0.004, along ? 0.6 : -0.6, 0, TAU);
    pen.fill();
  });
  // The field: woven all over in small interlocking figures with no ground showing, on a lattice
  // of dark brown lines that wander a little as a hand-knotted rug's do; each diamond holds one of
  // five figures (a rosette in leaves, a cross flower, a pinwheel of leaves, a star, a hooked
  // lozenge), turned and mirrored from one to the next; madder, brick, brown and dull cream, close in
  // value, as old wool is. Over it a lobed medallion in the middle and a quarter of one in each
  // corner.
  const x0 = w * 0.135;
  const y0 = w * 0.135;
  const cell = w * 0.072;
  const grounds = ['#5A2620', '#62302A', '#52241E', '#5E2A22', '#4E2A2A'];
  // Muted brick and brown, a dull cream, and only one faded blue among them.
  const petals = ['#806650', '#7E3E2C', '#704630', '#544A4C', '#84583A', '#663628'];
  const leaves = ['#5A3E2E', '#7A5A36', '#5A5238', '#8E6440', '#6A3226'];
  const pick = (list) => list[Math.floor(rand() * list.length)];
  // Where a point of the lattice really lies: pulled a little off true, smoothly, so the lines
  // wander but every diamond still meets its neighbours.
  const warp = (x, y) => [x + cell * 0.08 * Math.sin(y * 0.0105 + 1.7 * Math.sin(x * 0.0065)), y + cell * 0.08 * Math.sin(x * 0.0095 + 1.3 * Math.sin(y * 0.0055))];
  const petal = (x, y, long, wide, a) => {
    pen.beginPath();
    pen.ellipse(x, y, long, wide, a, 0, TAU);
    pen.fill();
  };
  const motifs = [
    (s) => {
      pen.fillStyle = pick(leaves);
      for (let q = 0; q < 4; q += 1) { const a = (q * TAU) / 4; petal(Math.cos(a) * s * 0.26, Math.sin(a) * s * 0.26, s * 0.12, s * 0.06, a + 0.5); }
      pen.fillStyle = pick(petals);
      for (let q = 0; q < 8; q += 1) { const a = (q * TAU) / 8; petal(Math.cos(a) * s * 0.1, Math.sin(a) * s * 0.1, s * 0.07, s * 0.035, a); }
    },
    (s) => {
      pen.fillStyle = pick(petals);
      for (let q = 0; q < 4; q += 1) { const a = (q * TAU) / 4; petal(Math.cos(a) * s * 0.17, Math.sin(a) * s * 0.17, s * 0.15, s * 0.07, a); }
      pen.fillStyle = pick(leaves);
      for (let q = 0; q < 4; q += 1) { const a = (q * TAU) / 4 + TAU / 8; petal(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2, s * 0.05, s * 0.05, 0); }
    },
    (s) => {
      pen.fillStyle = pick(leaves);
      for (let q = 0; q < 4; q += 1) { const a = (q * TAU) / 4; petal(Math.cos(a) * s * 0.16 + Math.cos(a + 1.3) * s * 0.07, Math.sin(a) * s * 0.16 + Math.sin(a + 1.3) * s * 0.07, s * 0.17, s * 0.06, a + 0.9); }
      pen.fillStyle = pick(petals);
      petal(0, 0, s * 0.08, s * 0.08, 0);
    },
    (s) => {
      pen.fillStyle = pick(petals);
      pen.beginPath();
      for (let q = 0; q < 16; q += 1) {
        const a = (q * TAU) / 16;
        const r = q % 2 ? s * 0.13 : s * 0.3;
        if (q === 0) pen.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else pen.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      pen.closePath();
      pen.fill();
    },
    (s) => {
      pen.fillStyle = pick(leaves);
      pen.beginPath();
      pen.moveTo(0, -s * 0.3);
      pen.lineTo(s * 0.3, 0);
      pen.lineTo(0, s * 0.3);
      pen.lineTo(-s * 0.3, 0);
      pen.closePath();
      pen.fill();
      pen.fillStyle = pick(petals);
      for (let q = 0; q < 4; q += 1) {
        const a = (q * TAU) / 4;
        pen.fillRect(Math.cos(a) * s * 0.3 - s * 0.04, Math.sin(a) * s * 0.3 - s * 0.04, s * 0.08 + Math.cos(a + 1.57) * s * 0.06, s * 0.08);
      }
      petal(0, 0, s * 0.1, s * 0.1, 0);
    },
  ];
  pen.save();
  pen.beginPath();
  pen.rect(x0, y0, w - 2 * x0, h - 2 * y0);
  pen.clip();
  for (let j = -1; j < (h - 2 * y0) / (cell / 2) + 2; j += 1) {
    for (let i = -1; i < (w - 2 * x0) / cell + 2; i += 1) {
      const cx = x0 + i * cell + (j % 2 ? cell / 2 : 0);
      const cy = y0 + (j * cell) / 2;
      const corners = [[cx, cy - cell / 2], [cx + cell / 2, cy], [cx, cy + cell / 2], [cx - cell / 2, cy]].map(([x, y]) => warp(x, y));
      pen.fillStyle = pick(grounds);
      pen.beginPath();
      corners.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.closePath();
      pen.fill();
      pen.strokeStyle = '#3A2420';
      pen.lineWidth = cell * 0.09;
      pen.stroke();
      const [mx, my] = warp(cx, cy);
      pen.save();
      pen.translate(mx, my);
      pen.rotate(Math.floor(rand() * 4) * (Math.PI / 2));
      pen.scale(rand() < 0.5 ? -1 : 1, 1);
      motifs[Math.floor(rand() * motifs.length)](cell);
      pen.fillStyle = '#2A1E24';
      petal(0, 0, cell * 0.035, cell * 0.035, 0);
      pen.restore();
      // A small flower where the lattice crosses.
      pen.fillStyle = pick(['#806650', '#8A4630', '#5A3A2C']);
      const [tx, ty] = corners[0];
      for (let q = 0; q < 4; q += 1) { const a = (q * TAU) / 4; petal(tx + Math.cos(a) * cell * 0.06, ty + Math.sin(a) * cell * 0.06, cell * 0.06, cell * 0.03, a); }
    }
  }
  // A lobed medallion: navy edged in cream, rings of petals inward to a madder heart and a rosette,
  // and a pendant above and below it; `quarter` pieces of the same in the corners.
  const lobed = (x, y, rx, ry, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    for (let k = 0; k <= 200; k += 1) {
      const t = (k / 200) * TAU;
      const r = 0.86 + 0.14 * Math.abs(Math.cos(t * 6));
      if (k === 0) pen.moveTo(x + Math.cos(t) * rx * r, y + Math.sin(t) * ry * r);
      else pen.lineTo(x + Math.cos(t) * rx * r, y + Math.sin(t) * ry * r);
    }
    pen.closePath();
    pen.fill();
  };
  const medallion = (x, y, rx, ry) => {
    lobed(x, y, rx, ry, '#806650');
    lobed(x, y, rx * 0.95, ry * 0.95, '#3E2622');
    for (const [k, n, color] of [[0.8, 28, '#94603E'], [0.62, 22, '#806650'], [0.45, 16, '#6E4A3C']]) {
      pen.fillStyle = color;
      for (let q = 0; q < n; q += 1) {
        const t = (q / n) * TAU;
        petal(x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k, cell * 0.3, cell * 0.12, t);
      }
    }
    lobed(x, y, rx * 0.34, ry * 0.34, '#806650');
    lobed(x, y, rx * 0.31, ry * 0.31, '#5A2620');
    pen.fillStyle = '#806650';
    for (let q = 0; q < 8; q += 1) { const a = (q * TAU) / 8; petal(x + Math.cos(a) * rx * 0.14, y + Math.sin(a) * ry * 0.14, rx * 0.1, rx * 0.04, a); }
    pen.fillStyle = '#2A1E24';
    petal(x, y, cell * 0.25, cell * 0.25, 0);
  };
  const centre = [w / 2, h / 2];
  for (const s of [-1, 1]) {
    pen.fillStyle = '#3E2622';
    pen.beginPath();
    pen.moveTo(centre[0] - w * 0.05, centre[1] + s * h * 0.12);
    pen.lineTo(centre[0], centre[1] + s * h * 0.19);
    pen.lineTo(centre[0] + w * 0.05, centre[1] + s * h * 0.12);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#806650';
    petal(centre[0], centre[1] + s * h * 0.17, cell * 0.4, cell * 0.4, 0);
  }
  medallion(centre[0], centre[1], w * 0.22, h * 0.13);
  for (const [cx, cy] of [[x0, y0], [w - x0, y0], [x0, h - y0], [w - x0, h - y0]]) medallion(cx, cy, w * 0.17, w * 0.17);
  pen.restore();
  // Wear: the pile thinner in patches.
  for (let k = 0; k < 900; k += 1) {
    pen.fillStyle = `rgba(${rand() < 0.5 ? '20,10,8' : '200,170,130'},0.06)`;
    pen.fillRect(rand() * w, rand() * h, 3 + rand() * 8, 2 + rand() * 4);
  }
  // Old wool under dust: everything drawn pulled a third of the way toward a dark brick, so from
  // the landing the rug reads as one dark field, as the target's does.
  pen.fillStyle = 'rgba(70,34,26,0.35)';
  pen.fillRect(0, 0, w, h);
}

// Gallifrey: the burnt orange sky, the second sun, the snow on the mountains, the Citadel under
// its glass dome, silver-leaved trees on the red grass.
function drawGallifrey(pen, w, h) {
  const sky = pen.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, '#5A1E14');
  sky.addColorStop(0.45, '#C2501E');
  sky.addColorStop(1, '#F2A04A');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255,236,180,0.9)';
  pen.beginPath();
  pen.arc(w * 0.72, h * 0.3, h * 0.09, 0, TAU);
  pen.fill();
  pen.fillStyle = 'rgba(255,210,150,0.7)';
  pen.beginPath();
  pen.arc(w * 0.84, h * 0.2, h * 0.04, 0, TAU);
  pen.fill();
  const range = (base, peak, color, snow, seed) => {
    const rand = dice(seed);
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(0, h);
    const points = [];
    for (let x = 0; x <= w; x += w / 14) {
      const y = base - rand() * peak;
      points.push([x, y]);
      pen.lineTo(x, y);
    }
    pen.lineTo(w, h);
    pen.fill();
    if (!snow) return;
    pen.fillStyle = snow;
    for (const [x, y] of points) {
      if (y > base - peak * 0.6) continue;
      pen.beginPath();
      pen.moveTo(x - w * 0.025, y + peak * 0.18);
      pen.lineTo(x, y);
      pen.lineTo(x + w * 0.025, y + peak * 0.18);
      pen.fill();
    }
  };
  range(h * 0.6, h * 0.3, '#7A4A52', '#F4EEF0', 3);
  range(h * 0.66, h * 0.16, '#5A2E30', null, 8);
  pen.fillStyle = 'rgba(210,235,255,0.35)';
  pen.beginPath();
  pen.arc(w * 0.38, h * 0.64, h * 0.16, Math.PI, 0);
  pen.fill();
  pen.fillStyle = '#E8E4D8';
  for (const [x, tall] of [[0.31, 0.12], [0.35, 0.18], [0.38, 0.22], [0.41, 0.15], [0.44, 0.1]]) pen.fillRect(w * x, h * (0.64 - tall), w * 0.012, h * tall);
  pen.strokeStyle = 'rgba(255,255,255,0.6)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(w * 0.38, h * 0.64, h * 0.16, Math.PI, 0);
  pen.stroke();
  const grass = pen.createLinearGradient(0, h * 0.64, 0, h);
  grass.addColorStop(0, '#8A2014');
  grass.addColorStop(1, '#4A0E0A');
  pen.fillStyle = grass;
  pen.fillRect(0, h * 0.64, w, h * 0.36);
  for (const [x, s] of [[0.1, 1], [0.18, 0.7], [0.88, 1.2], [0.62, 0.6]]) {
    pen.fillStyle = '#3A2420';
    pen.fillRect(w * x - 2, h * (0.9 - 0.22 * s), 4, h * 0.22 * s);
    pen.fillStyle = '#D8DCE4';
    pen.beginPath();
    pen.ellipse(w * x, h * (0.9 - 0.25 * s), w * 0.05 * s, h * 0.07 * s, 0, 0, TAU);
    pen.fill();
    pen.fillStyle = 'rgba(160,170,190,0.6)';
    pen.beginPath();
    pen.ellipse(w * x + 4, h * (0.9 - 0.23 * s), w * 0.035 * s, h * 0.04 * s, 0, 0, TAU);
    pen.fill();
  }
}

// Gallifrey as a globe: burnt orange land, dark seas, white poles, and the Citadel picked out in
// gold, under a net of brass lines.
function drawGlobe(pen, w, h) {
  // An old globe: parchment seas gone to honey under the varnish, lands in brown, a graticule.
  pen.fillStyle = '#C4A672';
  pen.fillRect(0, 0, w, h);
  const rand = dice(23);
  for (let k = 0; k < 16; k += 1) {
    const x = rand() * w;
    const y = h * (0.18 + rand() * 0.64);
    pen.fillStyle = k % 3 ? '#8A6438' : '#6E4C2A';
    for (const shift of [0, -w]) {
      pen.beginPath();
      pen.ellipse(x + shift, y, w * (0.03 + rand() * 0.08), h * (0.04 + rand() * 0.12), rand() * 3, 0, TAU);
      pen.fill();
    }
  }
  pen.strokeStyle = 'rgba(70,44,20,0.55)';
  pen.lineWidth = 1;
  for (let k = 1; k < 8; k += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * k) / 8);
    pen.lineTo(w, (h * k) / 8);
    pen.stroke();
  }
  for (let k = 0; k < 16; k += 1) {
    pen.beginPath();
    pen.moveTo((w * k) / 16, 0);
    pen.lineTo((w * k) / 16, h);
    pen.stroke();
  }
  // The varnish darker toward the poles.
  const age = pen.createLinearGradient(0, 0, 0, h);
  age.addColorStop(0, 'rgba(60,34,14,0.6)');
  age.addColorStop(0.25, 'rgba(60,34,14,0.1)');
  age.addColorStop(0.75, 'rgba(60,34,14,0.1)');
  age.addColorStop(1, 'rgba(60,34,14,0.6)');
  pen.fillStyle = age;
  pen.fillRect(0, 0, w, h);
  gallifreyan(pen, w * 0.72, h * 0.5, h * 0.16, 'rgba(90,56,24,0.7)', 3);
}

// A brass plate with engraved words.
function plate(words, size = 0.5) {
  return (pen, w, h) => {
    const face = pen.createLinearGradient(0, 0, 0, h);
    face.addColorStop(0, '#D8B468');
    face.addColorStop(0.5, '#A8823E');
    face.addColorStop(1, '#7A5A26');
    pen.fillStyle = face;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#4A3414';
    pen.lineWidth = Math.max(2, h * 0.05);
    pen.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    text(pen, words, w / 2, h * (0.5 + size * 0.36), { font: fitFont(pen, words, w * 0.86, Math.round(h * size), FACE, 600, 2), color: '#2A1A08', align: 'center', track: '2px' });
  };
}

// The cover of Love's Labour's Won: dulled gilt words on worn oxblood leather, like the stack it lies on.
function drawCover(pen, w, h) {
  pen.fillStyle = '#3E1812';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 140; k += 1) {                // the leather's wear: rubbed and darkened patches, the same each time
    const x = ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const y = ((Math.sin(k * 78.233) * 12543.817) % 1 + 1) % 1;
    const r = w * (0.03 + 0.08 * (((Math.sin(k * 3.7) * 9631.3) % 1 + 1) % 1));
    pen.fillStyle = k % 3 ? 'rgba(20,6,4,0.18)' : 'rgba(110,52,30,0.16)';
    pen.beginPath();
    pen.ellipse(x * w, y * h, r, r * 0.7, k, 0, Math.PI * 2);
    pen.fill();
  }
  const rub = pen.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.62);
  rub.addColorStop(0, 'rgba(0,0,0,0)');
  rub.addColorStop(1, 'rgba(120,62,36,0.35)');      // the edges and corners rubbed to brown
  pen.fillStyle = rub;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8A6A2E';
  pen.lineWidth = w * 0.012;
  pen.strokeRect(w * 0.07, h * 0.055, w * 0.86, h * 0.89);
  for (const [words, y, size] of [["LOVE'S", 0.3, 0.13], ["LABOUR'S", 0.44, 0.13], ['WON', 0.58, 0.13], ['W. SHAKESPEARE', 0.82, 0.07]]) {
    text(pen, words, w / 2, h * y, { font: fitFont(pen, words, w * 0.8, Math.round(w * size), FACE, 600, 1), color: '#A8843C', align: 'center' });
  }
}

// The pages of an open book.
function drawPages(pen, w, h) {
  pen.fillStyle = '#EDE2C8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(60,40,20,0.55)';
  for (const half of [0, 1]) {
    for (let k = 0; k < 16; k += 1) {
      const long = 0.6 + ((k * 37) % 10) / 30;
      pen.fillRect(w * (half * 0.5 + 0.06), h * (0.1 + k * 0.05), w * 0.38 * long, 2);
    }
  }
  pen.fillStyle = 'rgba(0,0,0,0.25)';
  pen.fillRect(w * 0.49, 0, w * 0.02, h);
  gallifreyan(pen, w * 0.75, h * 0.78, h * 0.12, 'rgba(60,30,10,0.7)', 2);
}

// Flame for the fire: hot white at the root through orange to nothing.
function drawFlame(pen, w, h) {
  const heat = pen.createRadialGradient(w / 2, h * 0.85, 0, w / 2, h * 0.7, h * 0.7);
  heat.addColorStop(0, 'rgba(255,240,190,1)');
  heat.addColorStop(0.25, 'rgba(255,170,60,0.9)');
  heat.addColorStop(0.6, 'rgba(220,70,20,0.45)');
  heat.addColorStop(1, 'rgba(120,20,0,0)');
  pen.fillStyle = heat;
  pen.beginPath();
  pen.moveTo(w * 0.1, h);
  pen.bezierCurveTo(w * 0.05, h * 0.5, w * 0.4, h * 0.35, w * 0.5, 0);
  pen.bezierCurveTo(w * 0.6, h * 0.35, w * 0.95, h * 0.5, w * 0.9, h);
  pen.closePath();
  pen.fill();
}

///////////////
// Shapes
///////////////

// A box from a to b, `w` by `d` across.
function strut(pile, material, a, b, w, d, shape = CUBE) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, to.clone().sub(from).normalize()));
  pile.put(material, shape, from.clone().lerp(to, 0.5).toArray(), [turn.x, turn.y, turn.z], [w, from.distanceTo(to), d]);
}

// The faces of the books on the shelves: one quad for each bay and shelf, each showing its own
// stretch of the atlas, all drawn as one mesh.
function spines() {
  const position = [];
  const normal = [];
  const uv = [];
  const color = [];
  const rand = dice(5);
  return {
    // A face `w` by `h` with its middle at `at`, facing n ([x, z]).
    add(at, n, w, h) {
      const t = [n[1], -n[0]];                      // to the right as the face is looked at
      // Each bay's books a little shorter or taller, and their bindings a little warmer, darker
      // or faded, so no two bays read alike.
      const short = h * 0.05 * rand() * rand();
      at = [at[0], at[1] - short / 2, at[2]];
      h -= short;
      const tone = [[1.12, 1.0, 0.86], [0.86, 0.84, 0.8], [1.0, 0.96, 1.04], [1.18, 1.1, 0.9], [0.92, 1.0, 0.92], [1, 1, 1]][Math.floor(rand() * 6)];
      for (let k = 0; k < 6; k += 1) color.push(...tone);
      const u0 = rand() * (1 - w / ATLAS.across);
      const u1 = u0 + w / ATLAS.across;
      const row = Math.floor(rand() * ATLAS.rows);
      const v0 = 1 - (row + 1) / ATLAS.rows;
      const v1 = 1 - row / ATLAS.rows;
      const corner = (s, k) => [at[0] + t[0] * s * w * 0.5, at[1] + k * h * 0.5, at[2] + t[1] * s * w * 0.5];
      const bl = corner(-1, -1);
      const br = corner(1, -1);
      const tr = corner(1, 1);
      const tl = corner(-1, 1);
      position.push(...bl, ...br, ...tr, ...bl, ...tr, ...tl);
      for (let k = 0; k < 6; k += 1) normal.push(n[0], 0, n[1]);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    },
    done(parent, material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    },
  };
}

// A wall of shelves along `run` ({ at: [x, z], n: [x, z], length }: from `at`, facing n, running
// to the right as it is faced), from y0 to y1 in `rows`, leaving `gaps` ([from, to] along it).
// `dress` (the room's materials) carves them: a turned half-column down each upright and a round-headed arch,
// edged in gilt, over each bay.
const REED = turnGrain(new THREE.CylinderGeometry(0.026, 0.026, 1, 3, 1, true, -Math.PI / 2, Math.PI));
const HEAD = 0.24;                                  // how far the arches reach down from the cornice
// One bay's arched head: carved mahogany over a round arch, a gilt line round it, leaves in the
// spandrels and a gilt keystone; nothing under the arch.
function drawHead(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const wood = pen.createLinearGradient(0, 0, 0, h);
  wood.addColorStop(0, '#54290F');
  wood.addColorStop(1, '#8E5229');
  pen.fillStyle = wood;
  const arch = (drop) => { pen.moveTo(0, h); pen.bezierCurveTo(w * 0.05, h * (0.22 + drop), w * 0.25, h * (0.17 + drop), w * 0.5, h * (0.17 + drop)); pen.bezierCurveTo(w * 0.75, h * (0.17 + drop), w * 0.95, h * (0.22 + drop), w, h); };
  pen.beginPath();
  arch(0);
  pen.lineTo(w, 0);
  pen.lineTo(0, 0);
  pen.closePath();
  pen.fill();
  for (const [ink, wide, drop] of [['#1C0A04', h * 0.1, -0.07], ['#E2B258', h * 0.075, 0]]) {
    pen.strokeStyle = ink;
    pen.lineWidth = wide;
    pen.beginPath();
    arch(drop);
    pen.stroke();
  }
  for (const side of [-1, 1]) {
    for (const [shift, ink] of [[h * 0.02, '#1C0A04'], [0, '#D09C48']]) {
      pen.fillStyle = ink;
      for (const [u, v, long, turn] of [[0.045, 0.2, 0.2, 1.2], [0.085, 0.13, 0.18, 0.5], [0.15, 0.09, 0.2, 0.12], [0.03, 0.42, 0.18, 1.45]]) {
        pen.beginPath();
        pen.ellipse(w / 2 + side * w * (0.5 - u) + shift, h * v + shift, h * long, h * 0.05, -side * turn, 0, TAU);
        pen.fill();
      }
    }
  }
  pen.fillStyle = '#E8BC64';
  pen.beginPath();
  pen.moveTo(w * 0.47, 0);
  pen.lineTo(w * 0.53, 0);
  pen.lineTo(w * 0.518, h * 0.3);
  pen.lineTo(w * 0.482, h * 0.3);
  pen.fill();
}

function shelving(pile, books, wood, run, y0, y1, rows, gaps, bay = BAY, dress = null) {
  const { at, n, length } = run;
  const t = [n[1], -n[0]];
  const turn = [0, Math.atan2(n[0], n[1]), 0];
  const spot = (u, off, y) => [at[0] + t[0] * u + n[0] * off, y, at[1] + t[1] * u + n[1] * off];
  const spans = [];
  let from = 0;
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (a > from) spans.push([from, a]);
    from = Math.max(from, b);
  }
  if (from < length) spans.push([from, length]);
  const plinth = 0.12;
  const pitch = (y1 - y0 - plinth - 0.06) / rows;
  for (const [a, b] of spans) {
    const long = b - a;
    if (long < 0.3) continue;
    const bays = Math.max(1, Math.ceil(long / bay - 1e-6));
    const wide = long / bays;
    const mid = (a + b) / 2;
    pile.put(wood, CUBE, spot(mid, DEEP / 2 + 0.01, y0 + plinth / 2), turn, [long, plinth, DEEP + 0.02]);
    pile.put(wood, CUBE, spot(mid, DEEP / 2 + 0.02, y1 - 0.04), turn, [long, 0.08, DEEP + 0.04]);
    for (let j = 1; j < rows; j += 1) {
      pile.put(wood, SHELF, spot(mid, DEEP / 2, y0 + plinth + j * pitch), turn, [long, 0.028, DEEP]);
      // Each board's front edge catching the light.
      pile.put(EDGE, LIP, spot(mid, DEEP + 0.001, y0 + plinth + j * pitch), turn, [long, 0.03, 0.004]);
    }
    for (let k = 0; k <= bays; k += 1) pile.put(wood, k === 0 || k === bays ? UPENDED : UPRIGHT, spot(a + k * wide, DEEP / 2 + 0.01, (y0 + y1) / 2), turn, [0.05, y1 - y0, DEEP + 0.02]);
    if (dress) {
      for (let k = 0; k <= bays; k += 1) pile.put(wood, REED, spot(a + k * wide, DEEP + 0.018, (y0 + y1) / 2), turn, [1, y1 - y0 - 0.1, 1]);
      const head = new THREE.PlaneGeometry(long, HEAD);
      for (let i = 0; i < 4; i += 1) head.attributes.uv.setX(i, head.attributes.uv.getX(i) * bays);
      pile.put(dress.heads, head, spot(mid, DEEP + 0.012, y1 - 0.07 - HEAD / 2), turn);
      pile.put(dress.gilt, CUBE, spot(mid, DEEP + 0.03, y1 - 0.085), turn, [long, 0.014, 0.03]);
    }
    for (let k = 0; k < bays; k += 1) {
      for (let j = 0; j < rows; j += 1) books.add(spot(a + (k + 0.5) * wide, DEEP - 0.05, y0 + plinth + (j + 0.5) * pitch + 0.007), n, wide - 0.05, pitch - 0.03);
    }
  }
}

// A wall from `at` along t, `length` long and `tall` high, facing n, with round-headed arches
// cut down to the floor: [[middle along the wall, half width, where the round head starts], ...].
export function arched(run, tall, arches) {
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  for (const [mid, half, spring] of [...arches].sort((p, q) => p[0] - q[0])) {
    outline.lineTo(mid - half, 0);
    outline.lineTo(mid - half, spring);
    for (let k = 1; k <= 16; k += 1) {
      const a = Math.PI - (k / 16) * Math.PI;
      outline.lineTo(mid + Math.cos(a) * half, spring + Math.sin(a) * half);
    }
    outline.lineTo(mid + half, 0);
  }
  outline.lineTo(run.length, 0);
  outline.lineTo(run.length, tall);
  outline.lineTo(0, tall);
  outline.closePath();
  const geometry = new THREE.ShapeGeometry(outline);
  geometry.rotateY(Math.atan2(run.n[0], run.n[1]));
  geometry.translate(run.at[0], LEVEL, run.at[1]);
  return geometry;
}

// The frame round an arch: posts up the sides and a moulding round its head, standing proud of
// the wall by `out`.
function surround(pile, material, run, [mid, half, spring], out, thick) {
  const t = [run.n[1], -run.n[0]];
  const turn = Math.atan2(run.n[0], run.n[1]);
  const spot = (u, y) => [run.at[0] + t[0] * u + run.n[0] * out, y, run.at[1] + t[1] * u + run.n[1] * out];
  for (const side of [-1, 1]) pile.put(material, CUBE, spot(mid + side * (half + thick / 2), LEVEL + spring / 2), [0, turn, 0], [thick, spring, thick * 0.8]);
  pile.put(material, new THREE.TorusGeometry(half + thick / 2, thick / 2, 4, 18, Math.PI), spot(mid, LEVEL + spring), [0, turn, 0]);
  pile.put(material, CUBE, spot(mid, LEVEL + spring + half + thick * 0.9), [0, turn, 0], [thick * 1.4, thick * 1.2, thick]);
}

// The walls, each as a run along it facing into the room, starting at its left as it is faced.
const WALLS = {
  north: { at: [X1, Z1], n: [0, -1], length: X1 - X0 },
  south: { at: [X0, Z0], n: [0, 1], length: X1 - X0 },
  east: { at: [X1, Z0], n: [-1, 0], length: Z1 - Z0 },
  west: { at: [X0, Z1], n: [1, 0], length: Z1 - Z0 },
};
const along = { west: (z) => Z1 - z, south: (x) => x - X0, east: (z) => z - Z0, north: (x) => X1 - x };

///////////////
// The room
///////////////

// Walls and floor, and the three storeys of shelves round them.
function shell(room, pile, books, m) {
  const doorAt = along.west(DOOR[2]);
  const archAt = along.south(ARCH[0]);
  const fireAt = along.north(FIRE[0]);
  const farAt = along.east(FAR.z);
  const walls = [
    arched(WALLS.west, TOP - LEVEL, [[doorAt, ENTRY.half, ENTRY.spring]]),
    arched(WALLS.south, TOP - LEVEL, [[archAt, PASS.half, PASS.spring]]),
    arched(WALLS.east, TOP - LEVEL, [[farAt, FAR.half, FAR.spring]]),
    arched(WALLS.north, TOP - LEVEL, []),
  ];
  for (const geometry of walls) pile.put(m.panel, geometry, [0, 0, 0]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(-Math.PI / 2), m.floor);
  floor.position.set(CX, LEVEL + 0.004, CZ);
  room.add(floor);

  // The lowest storey, round the walls but for the door, the arches and the fire. The east and
  // west runs stop short of the corners, where the north and south runs turn them.
  const low = [LEVEL, DECK - 0.16];
  const inset = (run) => ({ ...run, at: [run.at[0] + run.n[1] * DEEP, run.at[1] - run.n[0] * DEEP], length: run.length - DEEP * 2 });
  shelving(pile, books, m.case, WALLS.north, ...low, 8, [[fireAt - 1.15, fireAt + 1.15]], BAY, m);
  shelving(pile, books, m.case, WALLS.south, ...low, 8, [[archAt - PASS.half - 0.16, archAt + PASS.half + 0.16]], BAY, m);
  shelving(pile, books, m.case, inset(WALLS.east), ...low, 8, [[farAt - DEEP - FAR.half - 0.16, farAt - DEEP + FAR.half + 0.16]], BAY, m);
  shelving(pile, books, m.case, inset(WALLS.west), ...low, 8, [[doorAt - DEEP - ENTRY.half - 0.16, doorAt - DEEP + ENTRY.half + 0.16], [CABINET[0] - DEEP, CABINET[1] - DEEP]], BAY, m);
  // The storeys over it, on the galleries, all the way round.
  for (const [y0, y1, rows] of [[DECK, DECK2 - 0.16, 7], [DECK2, TOP - 0.3, 7]]) {
    shelving(pile, books, m.case, WALLS.north, y0, y1, rows, [], BAY, m);
    shelving(pile, books, m.case, WALLS.south, y0, y1, rows, [], BAY, m);
    shelving(pile, books, m.case, inset(WALLS.east), y0, y1, rows, [], BAY, m);
    shelving(pile, books, m.case, inset(WALLS.west), y0, y1, rows, [], BAY, m);
  }
  // A cornice where the walls meet the vault.
  for (const run of Object.values(WALLS)) {
    const t = [run.n[1], -run.n[0]];
    pile.put(m.case, CUBE, [run.at[0] + t[0] * run.length / 2 + run.n[0] * 0.25, TOP - 0.15, run.at[1] + t[1] * run.length / 2 + run.n[1] * 0.25], [0, Math.atan2(run.n[0], run.n[1]), 0], [run.length, 0.3, 0.5]);
    pile.put(m.gilt, CUBE, [run.at[0] + t[0] * run.length / 2 + run.n[0] * 0.5, TOP - 0.32, run.at[1] + t[1] * run.length / 2 + run.n[1] * 0.5], [0, Math.atan2(run.n[0], run.n[1]), 0], [run.length, 0.05, 0.06]);
  }
  const openings = [[WALLS.west, doorAt, ENTRY.half, ENTRY.spring], [WALLS.south, archAt, PASS.half, PASS.spring], [WALLS.east, farAt, FAR.half, FAR.spring]];
  for (const [run, mid, half, spring] of openings) surround(pile, m.case, run, [mid, half, spring], DEEP, 0.16);
  // The openings through the depth of the shelves: a face flush with the shelves with the arch
  // cut in it, and the reveal lining the arch from there back to the wall.
  for (const [run, mid, half, spring] of openings) {
    const t = [run.n[1], -run.n[0]];
    const turn = Math.atan2(run.n[0], run.n[1]);
    const spot = (u, off, y) => [run.at[0] + t[0] * u + run.n[0] * off, y, run.at[1] + t[1] * u + run.n[1] * off];
    const wide = half + 0.16;
    const face = spot(mid - wide, DEEP, 0);
    pile.put(m.case, arched({ at: [face[0], face[2]], n: run.n, length: wide * 2 }, DECK - 0.16 - LEVEL, [[wide, half, spring]]), [0, 0, 0]);
    for (const side of [-1, 1]) pile.put(m.reveal, CUBE, spot(mid + side * (half + 0.005), DEEP / 2, LEVEL + spring / 2), [0, turn, 0], [0.01, spring, DEEP]);
    pile.put(m.reveal, new THREE.CylinderGeometry(half, half, DEEP, 16, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), spot(mid, DEEP / 2, LEVEL + spring), [0, turn, 0]);
  }
}

// A gallery round the walls at `deck`: its floor, the brackets under it, a balustrade along its
// edge with a wooden rail, and round lamps set in its underside. The lowest (walked) has brass
// balusters, is open where the stair comes up onto the west gallery, and carries the rail the
// ladder hangs from; the one over it (`upper`) is seen from below and has a pierced brass
// balustrade, one painted face to each edge.
// A bracket from the shelves out to the gallery's edge: a pierced spandrel whose foot curves up
// from the wall, x out from the shelves and y down from the boards, with a gilt line along its curve.
const HANDRAIL = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateZ(Math.PI / 2);   // round, along x
const REACH = LEDGE - DEEP;
const sweep = (s) => [0.05 + (REACH - 0.1) * s ** 1.7, -0.6 * (1 - s) ** 1.7 - 0.03];
const BRACKET = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0, -0.63);
  for (let k = 0; k <= 6; k += 1) shape.lineTo(...sweep(k / 6));
  shape.lineTo(REACH - 0.05, 0);
  shape.closePath();
  shape.holes.push(new THREE.Path().setFromPoints(Array.from({ length: 7 }, (_, k) => new THREE.Vector2(0.2 + 0.11 * Math.cos((k / 7) * TAU), -0.17 + 0.11 * Math.sin((k / 7) * TAU)))));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035);
})();
const BRACKET_LINE = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, k) => new THREE.Vector3(...sweep(k / 6), 0))), 5, 0.02, 3);
// Carved panels, `long` by the gallery's depth, facing down; `turn` runs them along z.
function boarded(pile, material, at, long, turn = 0) {
  const face = new THREE.PlaneGeometry(long, LEDGE).rotateX(Math.PI / 2).rotateY(turn);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * Math.round(long / LEDGE));
  pile.put(material, face, at);
}
const LANDING = SHELFSTAIR.half[1] * 2 + 0.06;      // the gap in the west balustrade, from the south gallery's edge
function gallery(pile, m, deck = DECK, upper = false, room = null) {
  const inner = { x0: X0 + LEDGE, x1: X1 - LEDGE, z0: Z0 + LEDGE, z1: Z1 - LEDGE };
  const thick = 0.16;
  const y = deck - thick / 2;
  pile.put(m.case, CUBE, [CX, y, Z1 - LEDGE / 2], [0, 0, 0], [X1 - X0, thick, LEDGE]);
  pile.put(m.case, CUBE, [CX, y, Z0 + LEDGE / 2], [0, 0, 0], [X1 - X0, thick, LEDGE]);
  pile.put(m.case, CUBE, [X1 - LEDGE / 2, y, CZ], [0, 0, 0], [LEDGE, thick, inner.z1 - inner.z0]);
  pile.put(m.case, CUBE, [X0 + LEDGE / 2, y, CZ], [0, 0, 0], [LEDGE, thick, inner.z1 - inner.z0]);
  // The walked gallery's floor laid in the room's own boards.
  if (!upper) {
    const boards = (x, z, w, d) => {
      const face = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
      const uv = face.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * w) / (X1 - X0), (uv.getY(i) * d) / (Z1 - Z0));
      pile.put(m.floor, face, [x, deck + 0.004, z]);
    };
    for (const z of [Z1 - LEDGE / 2, Z0 + LEDGE / 2]) boards(CX, z, X1 - X0, LEDGE);
    for (const x of [X1 - LEDGE / 2, X0 + LEDGE / 2]) boards(x, CZ, LEDGE, inner.z1 - inner.z0);
  }
  // The underside of each lined with carved walnut panels, lit by its own lamps.
  const under = deck - thick - 0.002;
  boarded(pile, m.soffit, [CX, under, Z1 - LEDGE / 2], X1 - X0);
  boarded(pile, m.soffit, [CX, under, Z0 + LEDGE / 2], X1 - X0);
  for (const x of [X1 - LEDGE / 2, X0 + LEDGE / 2]) boarded(pile, m.soffit, [x, under, CZ], inner.z1 - inner.z0, Math.PI / 2);
  const edges = [
    [[inner.x0, inner.z1], [inner.x1, inner.z1]],
    [[inner.x1, inner.z1], [inner.x1, inner.z0]],
    [[inner.x1, inner.z0], [inner.x0, inner.z0]],
    [[inner.x0, inner.z0], [inner.x0, inner.z1]],
  ];
  const rail = deck + 0.95;
  edges.forEach(([a, b], side) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const turn = [0, Math.atan2(dir[0], dir[1]) + Math.PI / 2, 0];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const skip = side === 3 && !upper ? LANDING : 0;
    const railed = [a[0] + dir[0] * (long + skip) / 2, a[1] + dir[1] * (long + skip) / 2];
    pile.put(m.case, CUBE, [mid[0], deck - thick - 0.02, mid[1]], turn, [long + 0.2, 0.22, 0.12]);
    pile.put(m.trim, CUBE, [mid[0], deck - thick + 0.06, mid[1]], turn, [long + 0.22, 0.05, 0.16]);
    pile.put(m.gilt, CUBE, [mid[0], deck - thick - 0.1, mid[1]], turn, [long + 0.2, 0.03, 0.13]);
    // The lowest's rail brass, as the target's, over close slim brass balusters; the one over it
    // a wooden rail on its pierced face.
    pile.put(upper ? m.case : m.rail, upper ? CUBE : HANDRAIL, [railed[0], rail, railed[1]], turn, [long - skip + 0.1, upper ? 0.07 : 0.045, upper ? 0.12 : 0.055]);
    pile.put(m.rail, CUBE, [railed[0], deck + 0.1, railed[1]], turn, [long - skip, 0.04, 0.05]);
    if (!upper) pile.put(m.rail, CUBE, [railed[0], rail - 0.09, railed[1]], turn, [long - skip, 0.025, 0.04]);
    const count = Math.round(long / (upper ? 0.22 : 0.19));
    if (upper) {
      // One face of pierced brass along the whole edge, its balusters painted on it.
      const face = new THREE.PlaneGeometry(1, 1);
      const uv = face.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * long / BALUSTERS);
      pile.put(m.lattice, face, [mid[0], deck + 0.5, mid[1]], turn, [long, 0.8, 1]);
    }
    for (let k = 0; k <= count; k += 1) {
      if ((long * k) / count < skip) continue;
      const at = [a[0] + dir[0] * (long * k) / count, a[1] + dir[1] * (long * k) / count];
      if (k % (upper ? 9 : 10) === 0) {
        if (upper) pile.put(m.case, CUBE, [at[0], deck + 0.5, at[1]], [0, 0, 0], [0.09, 1.0, 0.09]);
        else {
          pile.put(m.rail, NEWEL, [at[0], deck, at[1]]);
          pile.put(m.rail, CUBE, [at[0], deck + 0.1, at[1]], [0, 0, 0], [0.12, 0.2, 0.12]);
        }
        pile.put(m.rail, BALL, [at[0], deck + 1.06, at[1]], [0, 0, 0], [0.05, 0.05, 0.05]);
      } else if (!upper) pile.put(m.rail, VASE, [at[0], deck + 0.12, at[1]]);
    }
    // Brackets under the gallery, from the shelves to its edge, but where an arch is cut in the
    // shelves under it, and over the fire.
    const brackets = Math.round(long / 1.9);
    const out = [-dir[1], dir[0]];                  // from the edge toward the wall
    for (let k = 0; k <= brackets; k += 1) {
      const at = [a[0] + dir[0] * (long * k) / brackets, a[1] + dir[1] * (long * k) / brackets];
      if (!upper && side === 3 && Math.abs(at[1] - DOOR[2]) < ENTRY.half + 0.25) continue;
      if (!upper && side === 2 && Math.abs(at[0] - ARCH[0]) < PASS.half + 0.25) continue;
      if (!upper && side === 1 && Math.abs(at[1] - FAR.z) < FAR.half + 0.25) continue;
      if (!upper && side === 0 && Math.abs(at[0] - FIRE[0]) < 1.3) continue;
      const foot = [at[0] + out[0] * REACH, deck - thick, at[1] + out[1] * REACH];
      const facing = [0, Math.atan2(out[1], -out[0]), 0];
      pile.put(m.case, BRACKET, foot, facing);
      pile.put(m.gilt, BRACKET_LINE, foot, facing);
    }
    // Round lamps in the gallery's underside, along its middle, each in an octagon of moulding.
    const lamps = Math.round(long / (upper ? 2.4 : 1.6));
    const middle = (LEDGE + DEEP) / 2;
    // The underside panelled: a moulding along its middle and across it between the lamps.
    pile.put(m.trim, CUBE, [mid[0] + out[0] * middle, deck - thick - 0.012, mid[1] + out[1] * middle], turn, [long, 0.02, 0.05]);
    for (let k = 0; k <= lamps * 2; k += 2) {      // between the lamps, not across them
      const u = (long * k) / (lamps * 2);
      pile.put(m.trim, CUBE, [a[0] + dir[0] * u + out[0] * middle, deck - thick - 0.012, a[1] + dir[1] * u + out[1] * middle], turn, [0.04, 0.02, LEDGE - DEEP - 0.1]);
    }
    for (let k = 0; k < lamps; k += 1) {
      const u = (long * (k + 0.5)) / lamps;
      const at = [a[0] + dir[0] * u + out[0] * middle, deck - thick - 0.03, a[1] + dir[1] * u + out[1] * middle];  // the lowest's hung under the moulding along it
      const big = upper ? 1 : 1.3;                  // the lowest's read large from under it (the target)
      // A small amber face deep in stepped octagons of moulding, as the target's soffit lamps.
      pile.put(m.coffer, DISC, at, [Math.PI / 2, 0, 0], [0.11 * big, 0.11 * big, 1]);
      pile.put(m.trim, OCTAGON, [at[0], at[1] - 0.005, at[2]], [Math.PI / 2, 0, Math.PI / 8], [0.17 * big, 0.17 * big, 0.3]);
      pile.put(m.gilt, OCTAGON, [at[0], at[1] - 0.01, at[2]], [Math.PI / 2, 0, Math.PI / 8], [0.26 * big, 0.26 * big, 0.26]);
      if (!upper && room && !LOW) glow(room, '#FFB060', 0.75, at[0], at[1] - 0.06, at[2], 0.42);
      // The lamp's light on the soffit round it and on the floor or the gallery under it.
      m.pools.put([at[0], at[1] - 0.003, at[2]], [0, -1, 0], 1.6, 1.6, 'round', 0.55);
      m.pools.put([at[0], (upper ? DECK : LEVEL) + 0.012, at[2]], [0, 1, 0], 2.2, 2.2, 'round', upper ? 0.35 : 0.16);
      if (!upper && k % 2 === 0) m.lamps.push(at);
    }
  });
  // The rail the ladder runs on, along the lowest gallery's north edge.
  if (!upper) pile.put(m.rail, POST.clone().rotateZ(Math.PI / 2), [CX, deck - 0.1, inner.z1 - 0.1], [0, 0, 0], [inner.x1 - inner.x0, 0.025, 0.025]);
}

// A library ladder that hangs from the brass rail on the gallery's edge and rolls along it.
const LADDER = SHELFLADDER;
function ladder(room, m) {
  const group = new THREE.Group();
  group.name = 'tardis-library-ladder';
  group.position.set(LADDER.x[1], DECK - 0.1, LADDER.z);   // at rest at the rail's east end, on the landing's right
  room.add(group);
  const pile = heap(group);
  const tall = DECK - 0.1 - LEVEL;
  const foot = (side) => [side * 0.26, -tall, -LADDER.run];
  const head = (side) => [side * 0.22, 0.05, 0];
  for (const side of [-1, 1]) {
    strut(pile, m.ladder, foot(side), head(side), 0.055, 0.035);
    pile.put(m.brass, CUBE, [side * 0.22, 0.04, 0.03], [0, 0, 0], [0.03, 0.1, 0.08]);
    pile.put(m.iron, POST.clone().rotateZ(Math.PI / 2), [side * 0.27, -tall + 0.05, -LADDER.run], [0, 0, 0], [0.03, 0.05, 0.05]);
  }
  for (let k = 1; k < 12; k += 1) {
    const s = k / 12;
    const y = -tall * (1 - s) + 0.05 * s;
    const z = -LADDER.run * (1 - s);
    const half = 0.26 - 0.04 * s;
    pile.put(m.brass, POST.clone().rotateZ(Math.PI / 2), [0, y, z], [0, 0, 0], [half * 2, 0.016, 0.016]);
    pile.put(m.ladder, CUBE, [0, y - 0.015, z], [0, 0, 0], [half * 2, 0.018, 0.07]);
  }
  pile.done();
  return group;
}

// A second ladder, standing on the storey over the gallery and leaning on its east wall's shelves,
// as the target's stands on its far gallery. Seen and not walked.
function standingLadder(pile, m) {
  const z = CZ - 0.6;                               // seen from the landing beside the chandelier, under the vault's far end
  const head = [X1 - DEEP - 0.06, DECK2 + 2.25];
  const foot = [X1 - DEEP - 0.72, DECK2 + 0.02];
  for (const side of [-1, 1]) strut(pile, m.trim, [foot[0], foot[1], z + side * 0.25], [head[0], head[1], z + side * 0.21], 0.065, 0.04);
  for (let k = 1; k < 10; k += 1) {
    const s = k / 10;
    const at = [foot[0] + (head[0] - foot[0]) * s, foot[1] + (head[1] - foot[1]) * s, z];
    pile.put(m.brass, POST.clone().rotateX(Math.PI / 2), at, [0, 0, 0], [0.02, (0.25 - 0.04 * s) * 2, 0.02]);
  }
}

// The stair up to the gallery, along the south gallery's edge: sixteen solid oak steps rising
// west onto the west gallery, a string and a handrail on brass balusters on the open side.
function shelfStair(pile, m) {
  const [, z] = SHELFSTAIR.at;
  const wide = SHELFSTAIR.half[1] * 2;
  const run = SHELFSTAIR.foot - SHELFSTAIR.head;
  const steps = 16;
  const rise = (DECK - LEVEL) / steps;
  const tread = run / steps;
  for (let i = 0; i < steps; i += 1) {
    const x = SHELFSTAIR.foot - (i + 0.5) * tread;
    const h = rise * (i + 1);
    pile.put(m.wood, CUBE, [x, LEVEL + h / 2, z], [0, 0, 0], [tread + 0.02, h, wide + 0.04]);
    pile.put(m.trim, CUBE, [x + tread / 2 - 0.02, LEVEL + h - 0.015, z], [0, 0, 0], [0.05, 0.035, wide + 0.02]);
  }
  const open = z + wide / 2;                        // the open side, toward the room
  strut(pile, m.trim, [SHELFSTAIR.foot, LEVEL + 0.05, open + 0.03], [SHELFSTAIR.head, DECK - 0.05, open + 0.03], 0.06, 0.24);
  strut(pile, m.wood, [SHELFSTAIR.foot, LEVEL + 0.95, open - 0.05], [SHELFSTAIR.head + 0.1, DECK + 0.95, open - 0.05], 0.07, 0.09);
  for (let k = 0; k <= 8; k += 1) {
    const x = SHELFSTAIR.foot - 0.12 - (k / 8) * (run - 0.2);
    const floor = LEVEL + (DECK - LEVEL) * Math.min(1, (SHELFSTAIR.foot - x) / run);
    pile.put(m.brass, POST, [x, floor + 0.47, open - 0.05], [0, 0, 0], [0.014, 0.94, 0.014]);
  }
  pile.put(m.wood, CUBE, [SHELFSTAIR.foot - 0.04, LEVEL + 0.55, open - 0.05], [0, 0, 0], [0.1, 1.1, 0.1]);
}

// A reading stand in the gallery's north-east corner, worth the climb: a turned pedestal and a
// small top, with a blue diary on it.
function readingStand(pile, m) {
  const at = AREA.anchors.diary.at;
  pile.put(m.wood, POST, [at[0], DECK + 0.5, at[2]], [0, 0, 0], [0.05, 1.0, 0.05]);
  pile.put(m.wood, POST, [at[0], DECK + 0.03, at[2]], [0, 0, 0], [0.18, 0.06, 0.18]);
  pile.put(m.oak, CUBE, [at[0], at[1] - 0.04, at[2]], [0, AREA.anchors.diary.facing, 0], [0.36, 0.04, 0.3]);
  pile.put(m.trim, CUBE, [at[0], at[1] - 0.075, at[2]], [0, AREA.anchors.diary.facing, 0], [0.38, 0.03, 0.32]);
}

// The reading table: oak, green leather let into its top, six turned legs, two chairs each side,
// books in piles and one lying open, an inkwell and a pen. The top book of one pile is the lost
// play the tenth Doctor saw Shakespeare write. The middle is left clear for the journal.
// Drawn in the table's own frame (build's `desk`): x along it, z across, its middle at 0.
function readingTable(room, pile, m, stand = {}) {
  const [tx, tz] = [0, 0];
  const [hx, hz] = TABLE.half;
  const { table = pile, chairs = pile, books = pile } = stand;
  table.put(m.oak, CUBE, [tx, BOARD - 0.03, tz], [0, 0, 0], [hx * 2, 0.06, hz * 2]);
  table.put(m.leather, CUBE, [tx, BOARD + 0.002, tz], [0, 0, 0], [hx * 2 - 0.3, 0.004, hz * 2 - 0.3]);
  // A gilt line tooled round the leather, inside its edge.
  for (const [dx, dz, lx, lz] of [[0, hz - 0.19, hx * 2 - 0.38, 0.012], [0, -(hz - 0.19), hx * 2 - 0.38, 0.012], [hx - 0.19, 0, 0.012, hz * 2 - 0.38], [-(hx - 0.19), 0, 0.012, hz * 2 - 0.38]]) table.put(m.gilt, CUBE, [tx + dx, BOARD + 0.0045, tz + dz], [0, 0, 0], [lx, 0.002, lz]);
  table.put(m.oak, CUBE, [tx, BOARD - 0.12, tz], [0, 0, 0], [hx * 2 - 0.2, 0.12, hz * 2 - 0.2]);
  // Turned legs: a square block under the apron, a swelling vase, rings and a bun foot.
  const leg = new THREE.LatheGeometry([[0.001, 0], [0.05, 0], [0.06, 0.04], [0.045, 0.09], [0.04, 0.14], [0.07, 0.26], [0.075, 0.34], [0.05, 0.44], [0.058, 0.47], [0.04, 0.5], [0.04, 0.56], [0.055, 0.58], [0.055, 0.73], [0.001, 0.73]].map(([r, h]) => new THREE.Vector2(r, h)), 10);
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 1]) {
      const at = [tx + sx * (hx - 0.16), tz + sz * (hz - 0.16)];
      table.put(m.oak, leg, [at[0], LEVEL, at[1]]);
    }
  }
  // A stretcher low between the legs, along and across.
  table.put(m.oak, CUBE, [tx, LEVEL + 0.12, tz], [0, 0, 0], [hx * 2 - 0.3, 0.05, 0.08]);
  for (const sx of [-1, 1]) table.put(m.oak, CUBE, [tx + sx * (hx - 0.16), LEVEL + 0.12, tz], [0, 0, 0], [0.07, 0.05, hz * 2 - 0.32]);
  for (const [cx, cz, turn] of CHAIRS) chair(chairs, m, [tx + cx, tz + cz], turn);
  // Piles of books, and one open.
  const rand = dice(17);
  let top = BOARD;
  // Laid out as the target's: the globe at the near end, a tall stack of books before it, the
  // lamps and an open book in the middle, the orrery at the far end.
  for (const [bx, bz, count, red] of PILES.map(([x, z, n, r]) => [tx + x, tz + z, n, r])) {
    let y = BOARD;
    for (let k = 0; k < count; k += 1) {
      const thick = 0.05 + rand() * 0.04;
      const color = red ? m.redBook : [m.redBook, m.tanBook, m.greenBook, m.blueBook][k % 4];
      const last = k === count - 1;
      books.put(color, CUBE, [bx + (last ? 0 : (rand() - 0.5) * 0.04), y + thick / 2, bz + (last ? 0 : (rand() - 0.5) * 0.04)], [0, last ? 0 : (rand() - 0.5) * 0.5, 0], [0.26 + (last ? 0 : rand() * 0.06), thick, 0.34 + (last ? 0 : rand() * 0.06)]);
      books.put(m.paper, CUBE, [bx, y + thick / 2, bz], [0, 0, 0], [0.2, thick * 0.8, 0.28]);
      books.put(m.gilt, CUBE, [bx - 0.135, y + thick / 2, bz], [0, 0, 0], [0.004, thick * 0.3, 0.3]);
      y += thick;
    }
    if (top === BOARD) top = y;
  }
  const cover = sign(room, 0.22, 0.3, drawCover, { x: tx + PILES[0][0], y: top + 0.002, z: tz + PILES[0][1], rx: -Math.PI / 2, ppm: 900 });
  // The open book before the lamps, its cream pages lit by them, the brightest thing on the table.
  const leaves = canvasTex(448, 304, drawPages);
  const pages = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: leaves, color: '#F4E2BC', emissive: '#FFE4B0', emissiveMap: leaves, emissiveIntensity: LOW ? 0 : 0.75, roughness: 0.9 }));
  pages.position.set(tx + 0.05, BOARD + 0.03, tz + 0.3);
  pages.rotation.y = -0.12;
  room.add(pages);
  pile.put(m.redBook, CUBE, [tx + 0.05, BOARD + 0.012, tz + 0.3], [0, -0.12, 0], [0.76, 0.024, 0.5]);
  // An inkwell and a pen.
  pile.put(m.glass, POST, [tx + 0.75, BOARD + 0.04, tz + 0.15], [0, 0, 0], [0.04, 0.08, 0.04]);
  pile.put(m.brass, POST, [tx + 0.75, BOARD + 0.085, tz + 0.15], [0, 0, 0], [0.025, 0.012, 0.025]);
  strut(pile, m.paper, [tx + 0.82, BOARD + 0.004, tz + 0.3], [tx + 1.0, BOARD + 0.006, tz + 0.22], 0.008, 0.008);
  return cover;
}

// A library chair: four square legs, a green leather seat pad on its frame, a back of five slats
// under a curved top rail, facing `turn`.
function chair(pile, m, [x, z], turn) {
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  const at = (u, y, v) => [x + u * c + v * s, LEVEL + y, z - u * s + v * c];
  for (const u of [-0.21, 0.21]) {
    for (const v of [-0.2, 0.2]) pile.put(m.oak, CUBE, at(u, 0.22, v), [0, turn, 0], [0.055, 0.44, 0.055]);
    strut(pile, m.oak, at(u, 0.44, -0.2), at(u * 1.05, 1.0, -0.28), 0.06, 0.05);
  }
  pile.put(m.oak, CUBE, at(0, 0.45, 0), [0, turn, 0], [0.5, 0.05, 0.47]);
  pile.put(m.leather, CUBE, at(0, 0.49, 0.01), [0, turn, 0], [0.46, 0.05, 0.42]);
  pile.put(m.oak, CUBE, at(0, 0.97, -0.275), [-0.12, turn, 0], [0.5, 0.1, 0.04]);
  pile.put(m.oak, CUBE, at(0, 0.56, -0.215), [-0.12, turn, 0], [0.46, 0.04, 0.03]);
  for (const u of [-0.14, -0.07, 0, 0.07, 0.14]) strut(pile, m.oak, at(u, 0.56, -0.215), at(u, 0.92, -0.27), 0.03, 0.014);
}

// A reading lamp: a stepped brass foot, a tall turned stem and a green glass dome glowing over a
// bright bulb (the target's two, standing tall enough to read across the room).
const DOME = new THREE.SphereGeometry(0.16, 16, 6, 0, TAU, 0, Math.PI * 0.42);
function bankersLamp(parent, m, at) {
  const group = new THREE.Group();
  group.position.set(...at);
  parent.add(group);
  const pile = heap(group);
  pile.put(m.brass, new THREE.CylinderGeometry(0.07, 0.1, 0.035, 14), [0, 0.018, 0]);
  pile.put(m.brass, new THREE.CylinderGeometry(0.03, 0.05, 0.04, 10), [0, 0.055, 0]);
  pile.put(m.brass, POST, [0, 0.27, 0], [0, 0, 0], [0.012, 0.42, 0.012]);
  pile.put(m.brass, BALL, [0, 0.2, 0], [0, 0, 0], [0.024, 0.03, 0.024]);
  pile.put(m.brass, new THREE.CylinderGeometry(0.02, 0.012, 0.04, 8), [0, 0.47, 0]);
  pile.put(m.shade, DOME, [0, 0.4, 0]);
  pile.put(m.brass, new THREE.TorusGeometry(0.135, 0.006, 3, 20).rotateX(Math.PI / 2), [0, 0.4 + 0.16 * Math.cos(Math.PI * 0.42), 0]);
  pile.done();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 6), m.reader);
  bulb.position.set(0, 0.43, 0);
  group.add(bulb);
  const halo = glow(group, '#FFD890', 0.8, 0, 0.42, 0, 0.75);
  halo.userData.full = 0.75;
  return { group, bulb, halo, shade: m.shade };
}

// The globe of Gallifrey on its stand, at the table's west end, nearest the door. It spins when
// clicked.
function globe(room, m) {
  const group = new THREE.Group();
  group.name = 'tardis-library-globe';
  group.position.set(-TABLE.half[0] + 0.45, BOARD, -0.4);
  room.add(group);
  const pile = heap(group);
  // A turned stand on a round foot, three brass legs up to the horizon ring, and the meridian.
  const mid = 0.54;
  pile.put(m.oak, new THREE.CylinderGeometry(0.15, 0.18, 0.05, 16), [0, 0.025, 0]);
  pile.put(m.oak, new THREE.CylinderGeometry(0.04, 0.07, 0.16, 10), [0, 0.13, 0]);
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + 0.5;
    strut(pile, m.brass, [Math.sin(a) * 0.06, 0.2, Math.cos(a) * 0.06], [Math.sin(a) * 0.35, mid, Math.cos(a) * 0.35], 0.014, 0.014);
  }
  pile.put(m.brass, new THREE.TorusGeometry(0.35, 0.016, 4, 32).rotateX(Math.PI / 2), [0, mid, 0]);
  pile.put(m.brass, new THREE.TorusGeometry(0.33, 0.012, 4, 32), [0, mid, 0], [0, 0.6, 0.41]);
  pile.done();
  const tilt = new THREE.Group();
  tilt.position.set(0, mid, 0);
  tilt.rotation.z = 0.41;
  group.add(tilt);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.31, 28, 18), new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, drawGlobe), roughness: 0.45, metalness: 0.1 }));
  tilt.add(ball);
  return ball;
}

// The fire in the north wall: a dark wood surround and mantel, a hearth, the grate and its logs, a
// fire that flickers, and the painting of Gallifrey above it. Laid out along the wall from the
// middle of its mouth (`u`) and out from the wall (`off`).
function fireplace(room, pile, m) {
  const run = WALLS.north;
  const mid = along.north(FIRE[0]);
  const t = [run.n[1], -run.n[0]];
  const turn = Math.atan2(run.n[0], run.n[1]);
  const spot = (u, off, y) => [run.at[0] + t[0] * (mid + u) + run.n[0] * off, y, run.at[1] + t[1] * (mid + u) + run.n[1] * off];
  const put = (material, u, off, y, size, shape = CUBE, twist = 0) => pile.put(material, shape, spot(u, off, y), [0, turn + twist, 0], size);
  const mouth = [0.55, 0.95];                       // half the opening's width, and its height
  const breast = DECK - 0.16 - LEVEL;
  put(m.wood, 0, DEEP / 2, LEVEL + (mouth[1] + breast) / 2, [2.3, breast - mouth[1], DEEP]);
  for (const side of [-1, 1]) put(m.wood, side * (mouth[0] + 1.15) / 2, DEEP / 2, LEVEL + mouth[1] / 2, [1.15 - mouth[0], mouth[1], DEEP]);
  put(m.soot, 0, 0.06, LEVEL + mouth[1] / 2, [mouth[0] * 2, mouth[1], 0.12]);
  put(m.soot, 0, DEEP / 2, LEVEL + 0.01, [mouth[0] * 2, 0.02, DEEP]);
  // The surround: pilasters, a frieze, the mantel shelf, and the hearth before it, with a gilt
  // line under the mantel.
  for (const side of [-1, 1]) put(m.marble, side * (mouth[0] + 0.13), DEEP + 0.1, LEVEL + 0.6, [0.26, 1.2, 0.2]);
  put(m.marble, 0, DEEP + 0.1, LEVEL + 1.08, [mouth[0] * 2 + 0.52, 0.26, 0.2]);
  put(m.marble, 0, DEEP + 0.16, LEVEL + 1.245, [mouth[0] * 2 + 0.8, 0.07, 0.34]);
  put(m.marble, 0, DEEP + 0.3, LEVEL + 0.025, [mouth[0] * 2 + 0.9, 0.05, 0.7]);
  put(m.gilt, 0, DEEP + 0.21, LEVEL + 1.2, [mouth[0] * 2 + 0.56, 0.02, 0.02]);
  put(m.iron, 0, DEEP - 0.18, LEVEL + 0.1, [0.8, 0.03, 0.3]);
  for (const side of [-1, 1]) put(m.iron, side * 0.38, DEEP - 0.05, LEVEL + 0.18, [0.04, 0.36, 0.04]);
  for (const [du, twist, lift] of [[-0.12, 0.25, 0], [0.14, -0.2, 0], [0, 0, 0.08]]) put(m.log, du, DEEP - 0.2, LEVEL + 0.17 + lift, [0.065, 0.065, 0.62], POST.clone().rotateX(Math.PI / 2), twist);
  // On the mantel: two brass candlesticks and a carriage clock.
  for (const side of [-1, 1]) {
    put(m.brass, side * 0.85, DEEP + 0.15, LEVEL + 1.38, [0.025, 0.2, 0.025], POST);
    put(m.paper, side * 0.85, DEEP + 0.15, LEVEL + 1.55, [0.016, 0.14, 0.016], POST);
  }
  put(m.brass, 0.3, DEEP + 0.15, LEVEL + 1.37, [0.14, 0.18, 0.1]);
  const flames = new THREE.Group();
  flames.position.set(...spot(0, DEEP - 0.2, LEVEL + 0.17));
  flames.rotation.y = turn + Math.PI / 2;
  room.add(flames);
  const flame = new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, drawFlame), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const tongues = [];
  for (const [dz, twist, size] of [[-0.18, 0.4, 0.5], [0.05, -0.3, 0.6], [0.22, 0.2, 0.45], [0, 1.2, 0.55]]) {
    const tongue = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.5).translate(0, 0.25, 0), flame);
    tongue.position.set(0, 0, dz);
    tongue.rotation.y = twist + Math.PI / 2;
    tongue.scale.setScalar(size);
    flames.add(tongue);
    tongues.push({ tongue, size, phase: dz * 9 + twist });
  }
  const embers = glow(room, '#FF7A30', 1.0, ...spot(0, DEEP - 0.15, LEVEL + 0.25), 0.55);   // a low fire
  // The painting, in a gilt frame.
  // Toned down, as an old oil darkened under its varnish: nothing in the target's room glows red.
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshStandardMaterial({ map: canvasTex(600, 400, drawGallifrey), color: '#5A4A3E', roughness: 0.6, emissive: '#FFFFFF', emissiveIntensity: 0.025 }));
  art.material.emissiveMap = art.material.map;
  art.position.set(...spot(0, DEEP + 0.02, LEVEL + 2.2));
  art.rotation.y = turn;
  room.add(art);
  for (const [dy, du, h, w] of [[0.55, 0, 0.1, 1.7], [-0.55, 0, 0.1, 1.7], [0, 0.8, 1.2, 0.1], [0, -0.8, 1.2, 0.1]]) put(m.gilt, du, DEEP + 0.04, LEVEL + 2.2 + dy, [w, h, 0.06]);
  return { tongues, embers, light: spot(0, DEEP + 0.9, LEVEL + 0.7) };
}

// Two wing armchairs in red leather turned to the fire, a rug, and a small table with a teacup.
function fireside(room, pile, m, seats = pile) {
  const [fx, fz] = FIRE;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.4).rotateX(-Math.PI / 2), m.rug);
  rug.position.set(fx, LEVEL + 0.01, fz - 1.9);
  rug.rotation.y = Math.PI / 2;
  room.add(rug);
  // Turned from the fire toward the landing, the way the target shows them.
  for (const [x, z, turn] of ARMCHAIRS.slice(0, 2)) armchair(seats, m, [x, z], turn);
  const stand = [fx, fz - 2.55];
  pile.put(m.oak, new THREE.CylinderGeometry(0.26, 0.26, 0.04, 16), [stand[0], LEVEL + 0.58, stand[1]]);
  pile.put(m.oak, POST, [stand[0], LEVEL + 0.29, stand[1]], [0, 0, 0], [0.04, 0.56, 0.04]);
  pile.put(m.oak, new THREE.CylinderGeometry(0.06, 0.2, 0.05, 12), [stand[0], LEVEL + 0.03, stand[1]]);
  pile.put(m.china, new THREE.CylinderGeometry(0.08, 0.08, 0.01, 14), [stand[0] + 0.06, LEVEL + 0.605, stand[1] + 0.04]);
  pile.put(m.china, new THREE.CylinderGeometry(0.045, 0.035, 0.06, 12), [stand[0] + 0.06, LEVEL + 0.64, stand[1] + 0.04]);
  pile.put(m.tea, new THREE.CylinderGeometry(0.04, 0.04, 0.002, 12), [stand[0] + 0.06, LEVEL + 0.664, stand[1] + 0.04]);
  pile.put(m.redBook, CUBE, [stand[0] - 0.08, LEVEL + 0.615, stand[1] - 0.06], [0, 0.6, 0], [0.16, 0.03, 0.22]);
}

// A wing armchair: a deep seat and cushion, a tall back with wings, rolled arms, short legs.
function armchair(pile, m, [x, z], turn) {
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  const at = (u, y, v) => [x + u * c + v * s, LEVEL + y, z - u * s + v * c];
  for (const u of [-0.3, 0.3]) for (const v of [-0.28, 0.28]) pile.put(m.oak, CUBE, at(u, 0.06, v), [0, turn, 0], [0.06, 0.12, 0.06]);
  const round = new THREE.SphereGeometry(1, 14, 10);
  const roll = new THREE.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2);
  pile.put(m.chair, CUBE, at(0, 0.27, 0), [0, turn, 0], [0.8, 0.3, 0.72]);
  pile.put(m.chair, round, at(0, 0.45, 0.04), [0, turn, 0], [0.3, 0.09, 0.34]);
  pile.put(m.chair, CUBE, at(0, 0.85, -0.3), [-0.12, turn, 0], [0.8, 0.95, 0.16]);
  pile.put(m.chair, roll.clone().rotateY(Math.PI / 2), at(0, 1.3, -0.36), [-0.12, turn, 0], [0.8, 0.12, 0.12]);
  pile.put(m.chair, round, at(0, 0.82, -0.2), [-0.12, turn, 0], [0.34, 0.36, 0.09]);
  for (const side of [-1, 1]) {
    pile.put(m.chair, CUBE, at(side * 0.34, 0.48, 0.0), [0, turn, 0], [0.13, 0.2, 0.7]);
    pile.put(m.chair, roll, at(side * 0.35, 0.6, 0.02), [0, turn, 0], [0.09, 0.09, 0.74]);
    pile.put(m.chair, CUBE, at(side * 0.37, 1.0, -0.17), [0, turn + side * 0.25, 0], [0.08, 0.62, 0.34]);
  }
}

// The Encyclopedia Gallifreya: knowledge kept as liquid, glowing in rows of jars in a glazed
// cabinet set into the shelves south of the door.
const CABINET = [along.west(DOOR[2]) + 3.0, along.west(DOOR[2]) + 4.3];
function encyclopedia(room, pile, m) {
  const run = WALLS.west;
  const t = [run.n[1], -run.n[0]];
  const mid = (CABINET[0] + CABINET[1]) / 2;
  const wide = CABINET[1] - CABINET[0];
  const spot = (u, off, y) => [run.at[0] + t[0] * u + run.n[0] * off, y, run.at[1] + t[1] * u + run.n[1] * off];
  const turn = [0, Math.atan2(run.n[0], run.n[1]), 0];
  const top = DECK - 0.16;
  pile.put(m.wood, CUBE, spot(mid, DEEP / 2, LEVEL + 0.45), turn, [wide, 0.9, DEEP + 0.04]);
  pile.put(m.wood, CUBE, spot(mid, DEEP / 2, top - 0.1), turn, [wide, 0.2, DEEP + 0.04]);
  for (const side of [-1, 1]) pile.put(m.wood, CUBE, spot(mid + side * (wide / 2 - 0.05), DEEP / 2, (LEVEL + top) / 2), turn, [0.1, top - LEVEL, DEEP + 0.04]);
  pile.put(m.vial, CUBE, spot(mid, 0.03, (LEVEL + 0.9 + top - 0.2) / 2), turn, [wide - 0.1, top - LEVEL - 1.1, 0.02]);
  const shelves = [LEVEL + 0.9, LEVEL + 1.45, LEVEL + 2.0, LEVEL + 2.5];
  for (const y of shelves) pile.put(m.glass, CUBE, spot(mid, DEEP / 2, y), turn, [wide - 0.1, 0.02, DEEP - 0.04]);
  const colors = [m.liquidGold, m.liquidBlue, m.liquidGold, m.liquidRose, m.liquidBlue];
  shelves.slice(0, 3).forEach((y, row) => {
    for (let k = 0; k < 5; k += 1) {
      const u = CABINET[0] + 0.2 + k * ((wide - 0.4) / 4);
      const tall = 0.2 + ((k + row) % 3) * 0.05;
      pile.put(colors[(k + row) % colors.length], new THREE.CylinderGeometry(0.055, 0.06, tall * 0.7, 10), spot(u, DEEP / 2, y + 0.01 + tall * 0.35));
      pile.put(m.glass, new THREE.CylinderGeometry(0.065, 0.065, tall, 10, 1, true), spot(u, DEEP / 2, y + 0.01 + tall / 2));
      pile.put(m.brass, new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), spot(u, DEEP / 2, y + tall + 0.03));
    }
  });
  pile.put(m.glass, CUBE, spot(mid, DEEP + 0.01, (LEVEL + 0.9 + top - 0.2) / 2), turn, [wide - 0.16, top - LEVEL - 1.1, 0.01]);
  for (const y of [LEVEL + 0.9, top - 0.2]) pile.put(m.brass, CUBE, spot(mid, DEEP + 0.02, y), turn, [wide - 0.1, 0.03, 0.03]);
  pile.put(m.brass, CUBE, spot(mid, DEEP + 0.02, (LEVEL + 0.9 + top - 0.2) / 2), turn, [0.03, top - LEVEL - 1.1, 0.03]);
  const name = spot(mid, DEEP + 0.03, LEVEL + 0.72);
  sign(room, 1.0, 0.13, plate('ENCYCLOPEDIA GALLIFREYA', 0.45), { x: name[0], y: name[1], z: name[2], ry: turn[1], ppm: 400 });
  glow(room, '#FFC870', 1.8, ...spot(mid, DEEP / 2, LEVEL + 1.7), 0.35);
}

// The three stacks down the aisle to the pool: shelves both sides, an end panel with a brass
// plate saying what is shelved there, and a small brass lamp over the plate.
const STACK_BAYS = 3;                               // each run of a stack is three bays long, however long the stack
function stacks(room, pile, books, m) {
  const names = ['EARTH', 'GALLIFREY', 'EVERYWHERE ELSE'];
  STACKS.forEach((block, i) => {
    const [sx, sz] = block.at;
    const [hx, hz] = block.half;
    const tall = 2.7;
    const top = LEVEL + tall;
    for (const side of [-1, 1]) {
      shelving(pile, books, m.case, { at: [sx + side * (hx - DEEP), sz + side * hz], n: [side, 0], length: hz * 2 }, LEVEL, top, 7, [], (hz * 2) / STACK_BAYS, m);
    }
    pile.put(m.case, CUBE, [sx, LEVEL + tall / 2, sz], [0, 0, 0], [0.04, tall, hz * 2]);
    for (const end of [-1, 1]) pile.put(m.case, CUBE, [sx, LEVEL + tall / 2, sz + end * (hz + 0.02)], [0, 0, 0], [hx * 2 + 0.06, tall, 0.06]);
    pile.put(m.case, CUBE, [sx, top + 0.05, sz], [0, 0, 0], [hx * 2 + 0.12, 0.1, hz * 2 + 0.16]);
    // The cornice: a stepped moulding banded in gilt, and at each end a carved crest over turned
    // half-columns either side of the end panel.
    pile.put(m.trim, CUBE, [sx, top + 0.14, sz], [0, 0, 0], [hx * 2 + 0.2, 0.08, hz * 2 + 0.24]);
    pile.put(m.gilt, CUBE, [sx, top + 0.105, sz], [0, 0, 0], [hx * 2 + 0.21, 0.02, hz * 2 + 0.25]);
    pile.put(m.case, CUBE, [sx, top + 0.21, sz], [0, 0, 0], [hx * 2 + 0.26, 0.06, hz * 2 + 0.3]);
    for (const end of [-1, 1]) {
      const face = sz + end * (hz + 0.05);
      pile.put(m.case, CREST, [sx, top + 0.24, face], [0, end > 0 ? 0 : Math.PI, 0], [hx + 0.1, hx * 0.55, 1]);
      pile.put(m.gilt, new THREE.TorusGeometry(1, 0.06, 3, 14, Math.PI), [sx, top + 0.24, face + end * 0.03], [0, 0, 0], [hx * 0.7, hx * 0.38, 0.3]);
      pile.put(m.gilt, BALL, [sx, top + 0.24 + hx * 0.5, face + end * 0.02], [0, 0, 0], [0.05, 0.05, 0.05]);
      for (const side of [-1, 1]) {
        pile.put(m.trim, BALUSTER, [sx + side * (hx + 0.02), LEVEL + 0.06, face], [0, 0, 0], [1, (tall - 0.1) / 2.5, 1]);
        pile.put(m.case, CUBE, [sx + side * (hx + 0.02), LEVEL + 0.06, face], [0, 0, 0], [0.12, 0.12, 0.08]);
      }
    }
    sign(room, 0.62, 0.12, plate(names[i], 0.5), { x: sx, y: LEVEL + 1.7, z: sz + hz + 0.06, ppm: 400 });
    pile.put(m.brass, CUBE, [sx, LEVEL + 1.7, sz + hz + 0.055], [0, 0, 0], [0.68, 0.16, 0.01]);
    pile.put(m.brass, CUBE, [sx, LEVEL + 2.08, sz + hz + 0.1], [0, 0, 0], [0.03, 0.03, 0.16]);
    pile.put(m.brass, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), [sx, LEVEL + 2.05, sz + hz + 0.18], [0.5, 0, 0]);
    pile.put(m.bulb, CUBE, [sx, LEVEL + 2.03, sz + hz + 0.18], [0, 0, 0], [0.34, 0.01, 0.03]);
    glow(room, '#FFD38A', 0.6, sx, LEVEL + 1.95, sz + hz + 0.16, 0.45);
  });
}

// The great brass chandelier, hung over the well from the vault's crown: three tiers of candles
// on rings round a stem of brass knops, the tiers narrowing upward, a finial under it and a crown
// of brass over it on the chain.
function greatChandelier(room, pile, m) {
  const [x, z] = CHANDELIER;
  const y0 = LEVEL + 5.2;                           // the lowest tier
  const ceiling = vaultAt(z);
  pile.put(m.brass, POST, [x, (y0 + 1.95 + ceiling) / 2, z], [0, 0, 0], [0.018, ceiling - y0 - 1.95, 0.018]);
  pile.put(m.brass, new THREE.CylinderGeometry(0.3, 0.12, 0.12, 12), [x, ceiling - 0.06, z]);
  pile.put(m.brass, POST, [x, y0 + 0.75, z], [0, 0, 0], [0.045, 2.4, 0.045]);
  for (const [dy, r] of [[-0.42, 0.14], [0.32, 0.17], [0.98, 0.12], [1.62, 0.1], [1.98, 0.08]]) pile.put(m.brass, BALL, [x, y0 + dy, z], [0, 0, 0], [r, r * 0.8, r]);
  pile.put(m.brass, new THREE.ConeGeometry(0.08, 0.32, 8).rotateX(Math.PI), [x, y0 - 0.66, z]);
  // The crown over the top tier, a ring hung on four rods from the stem.
  pile.put(m.brass, new THREE.TorusGeometry(0.42, 0.02, 4, 24).rotateX(Math.PI / 2), [x, y0 + 1.9, z]);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    strut(pile, m.brass, [x + Math.sin(a) * 0.42, y0 + 1.9, z + Math.cos(a) * 0.42], [x, y0 + 2.15, z], 0.014, 0.014);
  }
  // The target's three tiers, widest at the top and narrowing down to the finial: 20, 14 and 8
  // tall candles, each arm hung with a crystal drop.
  for (const [r, lift, count] of [[1.35, 1.2, 20], [0.95, 0.6, 14], [0.55, 0, 8]]) {
    const y = y0 + lift;
    // A broad band of brass, two rings deep over a shallow dish, so each tier reads solid.
    pile.put(m.brass, new THREE.TorusGeometry(r, 0.045, 4, 40).rotateX(Math.PI / 2), [x, y, z]);
    pile.put(m.brass, new THREE.TorusGeometry(r * 0.99, 0.03, 4, 40).rotateX(Math.PI / 2), [x, y - 0.07, z]);
    pile.put(m.brass, new THREE.CylinderGeometry(r * 0.99, r * 0.86, 0.09, 28, 1, true), [x, y - 0.1, z]);
    pile.put(m.brass, new THREE.TorusGeometry(r * 0.5, 0.025, 4, 28).rotateX(Math.PI / 2), [x, y - 0.25, z]);
    for (let k = 0; k < count; k += 1) {
      const a = ((k + lift) / count) * TAU;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const p = [x + s * r, y, z + c * r];
      // An arm swung out and up from under the stem to the candle's cup.
      strut(pile, m.brass, [x + s * 0.05, y - 0.3, z + c * 0.05], [x + s * r * 0.55, y - 0.24, z + c * r * 0.55], 0.018, 0.018);
      strut(pile, m.brass, [x + s * r * 0.55, y - 0.24, z + c * r * 0.55], [p[0], y + 0.02, p[2]], 0.018, 0.018);
      pile.put(m.brass, new THREE.CylinderGeometry(0.055, 0.025, 0.06, 8), [p[0], y + 0.05, p[2]]);
      pile.put(m.wax, POST, [p[0], y + 0.17, p[2]], [0, 0, 0], [0.028, 0.2, 0.028]);
      pile.put(m.flame, new THREE.OctahedronGeometry(1), [p[0], y + 0.3, p[2]], [0, 0, 0], [0.028, 0.07, 0.028]);
      // A crystal drop hung under the ring between this candle and the next.
      const b = ((k + 0.5 + lift) / count) * TAU;
      pile.put(m.drop, new THREE.OctahedronGeometry(1), [x + Math.sin(b) * r * 0.97, y - 0.12, z + Math.cos(b) * r * 0.97], [0, 0, 0], [0.022, 0.05, 0.022]);
      // Each candle a bright warm point: a hot core in a wider halo (the target); at the lowest
      // graphics level the one glow it had.
      if (LOW) glow(room, '#FFC870', 0.32, p[0], y + 0.3, p[2], 0.6);
      else {
        glow(room, '#FFE6B0', 0.16, p[0], y + 0.305, p[2], 1);
        glow(room, '#FFB860', 0.62, p[0], y + 0.305, p[2], 0.7);
      }
    }
  }
  if (LOW) glow(room, '#FFB860', 3.2, x, y0 + 0.6, z, 0.22);
  else glow(room, '#FFB860', 4.6, x, y0 + 0.6, z, 0.34);
  return [x, y0 + 0.6, z];
}

// Over the north and south galleries a flat ceiling at the walls' top, set with round lamps; between
// them a shallow barrel vault from the north gallery's edge to the south, wall to wall, carried on an entablature
// round the well that stands on slender bronze columns at the upper gallery's edge. A deep rib
// crosses the vault from column to column, and from each column's head more ribs fan out over it
// (vault()); between them round coffers of stepped rings hold small amber lamps. Lunettes close it
// on the east and west walls, each set with roundels of its own.
const WELL = { x0: X0 + LEDGE, x1: X1 - LEDGE, z0: Z0 + LEDGE, z1: Z1 - LEDGE };
const BEAM = 0.32;                                  // the entablature's depth, on the columns' heads
const SPAN = (() => {
  const half = (WELL.z1 - WELL.z0) / 2;
  const r = (half * half + RISE * RISE) / (2 * RISE);
  return { r, a: Math.asin(half / r), drop: r * Math.cos(Math.asin(half / r)), y: TOP + BEAM };
})();
// The vault's surface at angle `a` across it (0 the crown) and `inset` in from it: [z, y].
const onVault = (a, inset = 0) => [CZ + (SPAN.r - inset) * Math.sin(a), SPAN.y - SPAN.drop + (SPAN.r - inset) * Math.cos(a)];
// Its height over a point `z` across the well.
const vaultAt = (z) => SPAN.y - SPAN.drop + Math.sqrt(SPAN.r ** 2 - (z - CZ) ** 2);
// Where the columns stand round the upper gallery's edge, two bays of the vault apart.
const BAYS = 6;
const COLUMNS = (() => {
  const out = [];
  const bay = (WELL.x1 - WELL.x0) / BAYS;
  for (let k = 0; k <= BAYS; k += 2) for (const z of [WELL.z0, WELL.z1]) out.push([WELL.x0 + k * bay, z]);
  return out;
})();
// The vault painted between its ribs: deep madder going to umber at the ribs, scrolled all over in
// gold leaf, a ring of Gallifreyan round each coffer and the coffers' light on the plaster. `lines`
// and `coffers` are where vault() stands them, in x and the angle across.
const drawVault = ({ lines, coffers }) => (pen, w, h) => {
  const m = w / (X1 - X0);                          // pixels to the metre
  const spot = (x, a) => [(x - X0) * m, h * (1 - (a + SPAN.a) / (2 * SPAN.a))];
  frescoed(pen, w, h, m);
  const trace = (line) => {
    pen.beginPath();
    line.forEach(([x, a], k) => (k ? pen.lineTo(...spot(x, a)) : pen.moveTo(...spot(x, a))));
    pen.stroke();
  };
  pen.lineJoin = 'round';
  for (const [wide, ink] of [[1.0, 'rgba(28,8,4,0.16)'], [0.7, 'rgba(28,8,4,0.2)'], [0.46, 'rgba(28,8,4,0.34)'], [0.4, '#D9A548'], [0.34, '#4A1A10'], [0.3, '#B07E30']]) {
    pen.lineWidth = wide * m;
    pen.strokeStyle = ink;
    lines.forEach(trace);
  }
  coffers.forEach(([x, a, r], k) => {
    const [px, py] = spot(x, a);
    lampLight(pen, px, py, r * 2.5 * m);
    pen.fillStyle = 'rgba(58,18,10,0.75)';
    pen.beginPath();
    pen.arc(px, py, r * 1.5 * m, 0, TAU);
    pen.fill();
    gallifreyan(pen, px, py, r * 1.5 * m, '#E8B65A', k + 2);
  });
};
function lampLight(pen, x, y, r) {
  pen.save();
  pen.globalCompositeOperation = 'lighter';
  const light = pen.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, 'rgba(255,170,80,0.6)');
  light.addColorStop(0.5, 'rgba(230,120,50,0.22)');
  light.addColorStop(1, 'rgba(200,90,30,0)');
  pen.fillStyle = light;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
  pen.restore();
}
// Mottled madder plaster with scrolls of gold leaf over it, `m` pixels to the metre.
function frescoed(pen, w, h, m) {
  const rand = dice(77);
  pen.fillStyle = '#7A3420';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) {
    const [x, y, r] = [rand() * w, rand() * h, (0.2 + rand() * 0.7) * m];
    const blot = pen.createRadialGradient(x, y, 0, x, y, r);
    const ink = ['150,72,38', '70,24,16', '120,46,26'][k % 3];
    blot.addColorStop(0, `rgba(${ink},0.3)`);
    blot.addColorStop(1, `rgba(${ink},0)`);
    pen.fillStyle = blot;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Scrolls: pairs of curling stems back to back, each with leaves and a berry at its heart.
  const cell = 0.78 * m;
  pen.lineCap = 'round';
  for (let j = 0; j * cell < h + cell; j += 1) {
    for (let i = 0; i * cell < w + cell; i += 1) {
      const [x, y] = [(i + 0.5) * cell, (j + 0.5) * cell];
      const hand = (i + j) % 2 ? 1 : -1;
      const at = (s) => { const a = s * TAU * 1.6 * hand + j * 0.9; const r = cell * 0.52 * (1 - s * 0.88); return [x + Math.cos(a) * r, y + Math.sin(a) * r, a]; };
      for (const [shift, ink, wide] of [[0.012 * m, 'rgba(30,8,4,0.6)', 0.03], [0, '#D8A24A', 0.024]]) {
        pen.strokeStyle = ink;
        pen.fillStyle = ink;
        pen.lineWidth = Math.max(1, wide * m);
        pen.beginPath();
        for (let k = 0; k <= 26; k += 1) { const [px, py] = at(k / 26); if (k) pen.lineTo(px + shift, py + shift); else pen.moveTo(px + shift, py + shift); }
        pen.stroke();
        for (let k = 1; k < 9; k += 1) {
          const [px, py, a] = at(k / 10);
          pen.beginPath();
          pen.ellipse(px + Math.cos(a) * 0.045 * m + shift, py + Math.sin(a) * 0.045 * m + shift, 0.055 * m, 0.02 * m, a + hand * 0.9, 0, TAU);
          pen.fill();
        }
        pen.beginPath();
        pen.arc(x + shift, y + shift, 0.04 * m, 0, TAU);
        pen.fill();
      }
    }
  }
}
// Mahogany: long streaked grain along the picture, dark pores and a few paler figures.
function drawGrain(pen, w, h) {
  const rand = dice(53);
  pen.fillStyle = '#9A5C34';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 170; k += 1) {
    const y = rand() * h;
    pen.strokeStyle = k % 3 ? `rgba(48,18,6,${0.12 + rand() * 0.3})` : `rgba(224,150,92,${0.1 + rand() * 0.2})`;
    pen.lineWidth = 1 + rand() * 4;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.bezierCurveTo(w * 0.3, y + (rand() - 0.5) * h * 0.09, w * 0.7, y + (rand() - 0.5) * h * 0.09, w, y);
    pen.stroke();
  }
}
// Old bronze: verdigris in clouds over brown metal, streaked, with the gilt rubbed through.
function drawPatina(pen, w, h) {
  const rand = dice(67);
  pen.fillStyle = '#5E6840';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 700; k += 1) {
    const [x, y, r] = [rand() * w, rand() * h, w * (0.012 + rand() * 0.05)];
    const ink = ['92,68,32', '66,96,74', '150,112,50', '44,46,26'][k % 4];
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue;
      const cloud = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      cloud.addColorStop(0, `rgba(${ink},0.3)`);
      cloud.addColorStop(1, `rgba(${ink},0)`);
      pen.fillStyle = cloud;
      pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
}
// Carved walnut under the galleries, a square of it as wide as a gallery is deep: four sunk panels in
// gilt beads, each with a boss of leaves, their edges lit on one side and shaded on the other.
function drawPanels(pen, w, h) {
  const rand = dice(31);
  pen.fillStyle = '#6E4022';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 260; k += 1) {
    pen.fillStyle = k % 2 ? 'rgba(38,16,6,0.2)' : 'rgba(170,104,56,0.14)';
    pen.fillRect(0, rand() * h, w, 1 + rand() * 3);
  }
  for (const [cx, cy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
    const half = w * 0.205;
    const [x, y] = [cx * w, cy * h];
    const quad = (points, ink) => { pen.fillStyle = ink; pen.beginPath(); points.forEach(([px, py], k) => (k ? pen.lineTo(x + px, y + py) : pen.moveTo(x + px, y + py))); pen.fill(); };
    const [o, n] = [half, half * 0.82];
    quad([[-o, -o], [o, -o], [n, -n], [-n, -n]], '#2A1208');
    quad([[-o, -o], [-n, -n], [-n, n], [-o, o]], '#3C1C0C');
    quad([[o, o], [-o, o], [-n, n], [n, n]], '#B27442');
    quad([[o, o], [n, n], [n, -n], [o, -o]], '#94592E');
    quad([[-n, -n], [n, -n], [n, n], [-n, n]], '#54301A');
    pen.strokeStyle = '#D6A24C';
    pen.lineWidth = w * 0.007;
    pen.strokeRect(x - o, y - o, o * 2, o * 2);
    pen.strokeRect(x - n * 0.9, y - n * 0.9, n * 1.8, n * 1.8);
    // A carved rosette: a ring of beads, long acanthus leaves and a round of short ones over them,
    // each leaf shaded from its root to its lit tip.
    pen.fillStyle = '#C8954A';
    for (let k = 0; k < 28; k += 1) {
      const a = (k / 28) * TAU;
      pen.beginPath();
      pen.arc(x + Math.cos(a) * n * 0.77, y + Math.sin(a) * n * 0.77, n * 0.026, 0, TAU);
      pen.fill();
    }
    for (const [count, long, broad, tip, off] of [[12, 0.68, 0.13, '#A56C34', 0], [8, 0.44, 0.13, '#D6A050', 0.4]]) {
      for (let k = 0; k < count; k += 1) {
        pen.save();
        pen.translate(x, y);
        pen.rotate((k / count) * TAU + off);
        const leaf = pen.createLinearGradient(0, 0, n * long, 0);
        leaf.addColorStop(0, '#2A1206');
        leaf.addColorStop(0.55, '#7A4820');
        leaf.addColorStop(1, tip);
        pen.fillStyle = leaf;
        pen.strokeStyle = '#1E0C04';
        pen.lineWidth = w * 0.004;
        pen.beginPath();
        pen.moveTo(0, 0);
        pen.bezierCurveTo(n * long * 0.4, -n * broad * 1.5, n * long * 0.8, -n * broad, n * long, 0);
        pen.bezierCurveTo(n * long * 0.8, n * broad, n * long * 0.4, n * broad * 1.5, 0, 0);
        pen.fill();
        pen.stroke();
        pen.beginPath();
        pen.moveTo(n * long * 0.2, 0);
        pen.lineTo(n * long * 0.92, 0);
        pen.stroke();
        pen.restore();
      }
    }
    pen.fillStyle = '#E0B05C';
    pen.beginPath();
    pen.arc(x, y, n * 0.14, 0, TAU);
    pen.fill();
  }
}
function vault(room, pile, m) {
  // The flat ceiling over the north and south galleries, and its lamps. Over the east and west
  // galleries the vault runs on to the end walls, so that from the door it shows over them.
  const strips = [
    [[CX, Z1 - LEDGE / 2], [X1 - X0, LEDGE], [1, 0]],
    [[CX, Z0 + LEDGE / 2], [X1 - X0, LEDGE], [1, 0]],
  ];
  for (const [[x, z], [w, d], dir] of strips) {
    boarded(pile, m.soffit, [x, TOP, z], w);
    const long = dir[0] ? w : d;
    const count = Math.round(long / 2.4);
    for (let k = 0; k < count; k += 1) {
      const u = -long / 2 + (long * (k + 0.5)) / count;
      const at = [x + dir[0] * u, TOP - 0.004, z + dir[1] * u];
      pile.put(m.case, DISC, [at[0], TOP - 0.002, at[2]], [Math.PI / 2, 0, 0], [0.56, 0.56, 1]);
      pile.put(m.coffer, DISC, [at[0], TOP - 0.012, at[2]], [Math.PI / 2, 0, 0], [0.24, 0.24, 1]);
      pile.put(m.gilt, OCTAGON, [at[0], at[1] - 0.01, at[2]], [Math.PI / 2, 0, Math.PI / 8], [0.32, 0.32, 0.3]);
      pile.put(m.gilt, OCTAGON, [at[0], at[1] - 0.01, at[2]], [Math.PI / 2, 0, Math.PI / 8], [0.55, 0.55, 0.4]);
    }
  }
  // The columns on the upper gallery's edge, each with a base and a capital, and the entablature
  // round the well on their heads.
  for (const [x, z] of COLUMNS) {
    pile.put(m.rib, POST, [x, (DECK2 + TOP) / 2, z], [0, 0, 0], [0.085, TOP - DECK2, 0.085]);
    pile.put(m.rib, CUBE, [x, DECK2 + 0.08, z], [0, 0, 0], [0.24, 0.16, 0.24]);
    pile.put(m.rib, new THREE.CylinderGeometry(0.17, 0.09, 0.22, 8), [x, TOP - 0.11, z]);
    pile.put(m.gilt, CUBE, [x, TOP - 0.26, z], [0, 0, 0], [0.2, 0.04, 0.2]);
  }
  for (const [x, z, w, d] of [[CX, WELL.z0, X1 - X0, 0.36], [CX, WELL.z1, X1 - X0, 0.36], [X0 + 0.18, CZ, 0.36, WELL.z1 - WELL.z0], [X1 - 0.18, CZ, 0.36, WELL.z1 - WELL.z0]]) {
    pile.put(m.case, CUBE, [x, TOP + BEAM / 2, z], [0, 0, 0], [w, BEAM, d]);
    pile.put(m.case, CUBE, [x, TOP + 0.02, z], [0, 0, 0], [w + 0.04, 0.05, d + 0.04]);
    // Two gilt lines along its underside.
    for (const e of [-0.13, 0.13]) pile.put(m.gilt, UNDER, w > d ? [x, TOP - 0.008, z + e] : [x + e, TOP - 0.008, z], [0, 0, 0], w > d ? [w, 0.01, 0.045] : [0.045, 0.01, d]);
  }
  // The barrel's skin, from the north edge of the well to the south.
  const N = 20;
  const position = [];
  const normal = [];
  const uv = [];
  for (let k = 0; k < N; k += 1) {
    const a = -SPAN.a + (2 * SPAN.a * k) / N;
    const b = -SPAN.a + (2 * SPAN.a * (k + 1)) / N;
    const [za, ya] = onVault(a);
    const [zb, yb] = onVault(b);
    position.push(X0, ya, za, X1, yb, zb, X0, yb, zb, X0, ya, za, X1, ya, za, X1, yb, zb);
    for (const s of [a, b, b, a, a, b]) normal.push(0, -Math.cos(s), -Math.sin(s));
    uv.push(0, k / N, 1, (k + 1) / N, 0, (k + 1) / N, 0, k / N, 1, k / N, 1, (k + 1) / N);
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  skin.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  pile.put(m.vault, skin, [0, 0, 0]);
  // The lunettes at either end, on the east and west walls.
  const arc = (inset) => Array.from({ length: N + 1 }, (_, k) => onVault(-SPAN.a + (2 * SPAN.a * k) / N, inset));
  const lunette = new THREE.Shape();
  arc(0).forEach(([z, y], k) => (k ? lunette.lineTo(z - CZ, y - SPAN.y) : lunette.moveTo(z - CZ, y - SPAN.y)));
  lunette.closePath();
  const end = new THREE.ShapeGeometry(lunette).rotateY(-Math.PI / 2);
  for (const x of [X0 + 0.01, X1 - 0.01]) pile.put(m.lunette, end, [x, SPAN.y, CZ]);
  // The ribs across it: a deep one from column to column, a slighter one between.
  const band = (deep) => {
    const shape = new THREE.Shape();
    arc(0.02).forEach(([z, y], k) => (k ? shape.lineTo(z - CZ, y - SPAN.y) : shape.moveTo(z - CZ, y - SPAN.y)));
    arc(deep).reverse().forEach(([z, y]) => shape.lineTo(z - CZ, y - SPAN.y));
    shape.closePath();
    return shape;
  };
  const deepRib = new THREE.ExtrudeGeometry(band(0.3), { depth: 0.24, bevelEnabled: false }).translate(0, 0, -0.12).rotateY(-Math.PI / 2);
  const fillet = new THREE.ExtrudeGeometry(band(0.33), { depth: 0.09, bevelEnabled: false }).translate(0, 0, -0.045).rotateY(-Math.PI / 2);   // a gilt line under each
  const bay = (WELL.x1 - WELL.x0) / BAYS;
  // Every rib's line and every coffer over the vault, as [x, a] points, for its painting.
  const painted = { lines: [], coffers: [] };
  // A deep rib across from each column to the one facing it; between the columns the ribs fan.
  for (let k = 0; k <= BAYS; k += 2) {
    pile.put(m.rib, deepRib, [WELL.x0 + k * bay, SPAN.y, CZ]);
    pile.put(m.gilt, fillet, [WELL.x0 + k * bay, SPAN.y, CZ]);
    painted.lines.push([[WELL.x0 + k * bay, -SPAN.a], [WELL.x0 + k * bay, SPAN.a]]);
  }
  for (const x of [X0 + 0.12, X1 - 0.12]) pile.put(m.rib, deepRib, [x, SPAN.y, CZ]);
  // Two gilt lines along the face of each that the room sees.
  for (const [from, to] of [[0.07, 0.1], [0.25, 0.29]]) {
    const line = new THREE.Shape();
    arc(from).forEach(([z, y], k) => (k ? line.lineTo(z - CZ, y - SPAN.y) : line.moveTo(z - CZ, y - SPAN.y)));
    arc(to).reverse().forEach(([z, y]) => line.lineTo(z - CZ, y - SPAN.y));
    line.closePath();
    pile.put(m.gilt, new THREE.ShapeGeometry(line).rotateY(-Math.PI / 2), [X1 - 0.243, SPAN.y, CZ]);
    pile.put(m.gilt, new THREE.ShapeGeometry(line).rotateY(Math.PI / 2), [X0 + 0.243, SPAN.y, CZ]);
  }
  // The fan, as the target's: from each column's head two ribs arch to meet the next column's in a
  // pointed arch (APEX of the way up), two more spread up to the crown a quarter bay either side,
  // and from each arch's point a rib runs on up to the crown with two spreading beside it. Round
  // coffers sit in the arches and along the crown between the ribs.
  const APEX = 0.42 * SPAN.a;
  const rib = (path) => {
    const line = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(...onVault3(...path(i / 12), 0.07)));
    pile.put(m.rib, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 10, 0.085, 4), [0, 0, 0]);
    const bead = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(...onVault3(...path(i / 8), 0.15)));
    pile.put(m.gilt, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bead), 6, 0.028, 3), [0, 0, 0]);
    painted.lines.push(Array.from({ length: 13 }, (_, i) => path(i / 12)));
  };
  const lean = Math.sin(Math.PI * 0.375);
  for (let k = 0; k <= BAYS; k += 2) {
    const xc = WELL.x0 + k * bay;
    for (const e of [-1, 1]) {
      for (const dir of [-1, 1]) {
        if (k + dir * 2 >= 0 && k + dir * 2 <= BAYS) rib((s) => [xc + dir * bay * s, e * (SPAN.a - (SPAN.a - APEX) * Math.sin(s * Math.PI * 0.375) / lean)]);
        rib((s) => [xc + dir * 0.25 * bay * s ** 1.5, e * SPAN.a * (1 - s)]);
      }
      if (k < BAYS) {
        const xa = xc + bay;
        for (const f of [-0.25, 0, 0.25]) rib((s) => [xa + f * bay * s ** 1.5, e * APEX * (1 - s)]);
      }
    }
  }
  // A coffer: three stepped rings round a dark well with the lamp's amber face in it, a soft halo
  // before it and its light on the vault round it.
  const coffer = (x, a, r) => {
    painted.coffers.push([x, a, r]);
    const turn = [a + Math.PI / 2, 0, 0];
    pile.put(m.trim, ROUND, onVault3(x, a, 0.02), turn, [r, r, 0.6]);
    pile.put(m.trim, ROUND, onVault3(x, a, 0.05), turn, [r * 0.8, r * 0.8, 0.5]);
    pile.put(m.gilt, ROUND, onVault3(x, a, 0.08), turn, [r * 0.6, r * 0.6, 0.4]);
    pile.put(m.coffer, DISC, onVault3(x, a, 0.075), turn, [r * 0.34, r * 0.34, 1]);
    const [gz, gy] = onVault(a, 0.3);
    glow(room, '#FFB060', r * 2.2, x, gy, gz, 0.4);
    m.pools.put(onVault3(x, a, 0.02), [0, -Math.cos(a), -Math.sin(a)], r * 4.6, r * 4.6, 'round', 0.5);
  };
  // Along the crown, between the columns and over the east and west galleries; and one in each
  // pointed arch.
  const crown = [(X0 + WELL.x0) / 2, ...Array.from({ length: BAYS }, (_, i) => WELL.x0 + (i + 0.5) * bay), (WELL.x1 + X1) / 2];
  for (const x of crown) coffer(x, 0, 0.4);
  for (let k = 1; k < BAYS; k += 2) for (const e of [-1, 1]) coffer(WELL.x0 + k * bay, e * 0.68 * SPAN.a, 0.52);
  // And a row either side of the crown, in the cells over the arches between a column's fan and
  // the next arch's: the target's vault is coffered all over.
  for (const x of crown) for (const e of [-1, 1]) coffer(x, e * 0.38 * SPAN.a, 0.36);
  m.vault.map = canvasTex(LOW ? 1024 : 2048, LOW ? 672 : 1344, drawVault(painted));
  m.vault.emissiveMap = m.vault.map;
  // Each lunette coffered as the vault is, which is what the landing sees of it over the east
  // gallery: two rows of round stepped coffers (five over the beam, four over the joins between
  // them), each lower one under a pointed arch of verdigris rib and each upper one under another
  // springing from the lower arches' points.
  const lowRow = TOP + BEAM + 0.5;
  const highRow = TOP + BEAM + 1.15;
  const roundels = [...[-2.5, -1.25, 0, 1.25, 2.5].map((dz) => [dz, lowRow, 0.22]), ...[-1.875, -0.625, 0.625, 1.875].map((dz) => [dz, highRow, 0.2])];
  // A pointed arch on the wall from (z0, y) to (z1, y), its point `high` over them: two arcs, each
  // struck from the other's springing, flattened to that height.
  const pointed = (x, z0, z1, y, high) => {
    const span = z1 - z0;
    for (const side of [-1, 1]) {
      const line = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * (Math.PI / 3);
        const dz = span - span * Math.cos(a);
        const dy = (span * Math.sin(a) * high) / (span * Math.sin(Math.PI / 3));
        return new THREE.Vector3(x, y + dy, side < 0 ? z0 + dz : z1 - dz);
      });
      pile.put(m.rib, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 6, 0.06, 3), [0, 0, 0]);
    }
  };
  for (const [x, turn] of [[X1 - 0.03, -Math.PI / 2], [X0 + 0.03, Math.PI / 2]]) {
    const out = Math.sign(turn);                      // from the wall into the room, along x
    for (const [dz, y, r] of roundels) {
      const at = [x, y, CZ + dz];
      pile.put(m.trim, ROUND, at, [0, turn, 0], [r * 2.1, r * 2.1, 0.6]);
      pile.put(m.trim, ROUND, [x + out * 0.02, y, CZ + dz], [0, turn, 0], [r * 1.7, r * 1.7, 0.5]);
      pile.put(m.gilt, ROUND, [x + out * 0.035, y, CZ + dz], [0, turn, 0], [r * 1.3, r * 1.3, 0.4]);
      pile.put(m.coffer, DISC, [x + out * 0.03, y, CZ + dz], [0, turn, 0], [r * 0.6, r * 0.6, 1]);
      if (!LOW) glow(room, '#FFB060', r * 3, x + out * 0.25, y, CZ + dz, 0.4);
      m.pools.put([x + out * 0.004, y, CZ + dz], [out, 0, 0], r * 7, r * 7, 'round', 0.45);
    }
    const face = x + out * 0.06;
    for (const dz of [-2.5, -1.25, 0, 1.25, 2.5]) pointed(face, CZ + dz - 0.625, CZ + dz + 0.625, TOP + BEAM + 0.02, 0.92);
    for (const dz of [-1.875, -0.625, 0.625, 1.875]) pointed(face, CZ + dz - 0.625, CZ + dz + 0.625, TOP + BEAM + 0.94, 0.62);
  }
}
const onVault3 = (x, a, inset) => { const [z, y] = onVault(a, inset); return [x, y, z]; };

// A sign hung from the gallery's edge over the aisle, pointing the way to the pool.
function pointer(room, pile, m) {
  const y = DECK - 0.48;
  const z = Z0 + LEDGE + 0.04;
  sign(room, 1.5, 0.3, plate('SWIMMING POOL', 0.46), { x: ARCH[0], y, z, ppm: 300 });
  pile.put(m.wood, CUBE, [ARCH[0], y, z - 0.02], [0, 0, 0], [1.58, 0.38, 0.03]);
  for (const side of [-1, 1]) pile.put(m.brass, POST, [ARCH[0] + side * 0.6, (y + 0.19 + DECK - 0.27) / 2, z - 0.02], [0, 0, 0], [0.008, DECK - 0.27 - y - 0.19, 0.008]);
}

// Brass lamps on the shelves' faces round every storey, each a small arm and a glowing shade, but
// where the door, the arches and the fire break the shelves.
function sconces(room, pile, m) {
  const seen = [];                                  // the lowest storey's, for the boards to mirror
  const gaps = {
    west: [[along.west(DOOR[2]), ENTRY.half + 0.6], [(CABINET[0] + CABINET[1]) / 2, 1.0]],
    south: [[along.south(ARCH[0]), PASS.half + 0.6]],
    east: [[along.east(FAR.z), FAR.half + 0.6]],
    north: [[along.north(FIRE[0]), 1.6]],
  };
  for (const [name, run] of Object.entries(WALLS)) {
    const t = [run.n[1], -run.n[0]];
    const turn = Math.atan2(run.n[0], run.n[1]);
    const count = Math.round(run.length / 3.2);
    for (const [y, low] of [[LEVEL + 2.62, true], [DECK + 2.5, false], [DECK2 + 2.2, false]]) {
      for (let k = 0; k < count; k += 1) {
        const u = (run.length * (k + 0.5)) / count;
        if (low && gaps[name].some(([at, half]) => Math.abs(u - at) < half)) continue;
        const spot = (off, dy) => [run.at[0] + t[0] * u + run.n[0] * off, y + dy, run.at[1] + t[1] * u + run.n[1] * off];
        pile.put(m.brass, CUBE, spot(DEEP + 0.07, 0.06), [0, turn, 0], [0.025, 0.025, 0.16]);
        pile.put(m.brass, CUBE, spot(DEEP + 0.03, 0), [0, turn, 0], [0.08, 0.16, 0.02]);
        pile.put(m.sconce, SHADE, spot(DEEP + 0.15, 0.02), [0, turn, 0]);
        if (low) seen.push(spot(DEEP + 0.15, 0.02));
        glow(room, '#FFC070', 0.55, ...spot(DEEP + 0.16, -0.02), 0.55);
        m.warm.put(spot(DEEP + 0.03, -0.5), [run.n[0], 0, run.n[1]], 1.7, 2.3, 'fall', 0.5);
      }
    }
  }
  return seen;
}

// The spiral stair: wedge treads round a brass newel from the floor, past the gallery's south edge,
// up to a landing on the storey over it, a brass baluster at each tread's end carrying a wooden
// rail. Seen and not walked.
function spiral(pile, m) {
  const [x, z] = SPIRAL.at;
  const steps = 32;
  const rise = (DECK2 - LEVEL) / steps;
  const step = TAU / 14;
  const end = Math.PI;                              // the top tread points south, to the gallery over the stair
  const reach = SPIRAL.r;
  // The newel: a fluted bronze shaft on a stepped foot, a turned collar where every fourth
  // tread meets it, and a ball on its head.
  const shaft = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
  const ring = shaft.attributes.position;
  for (let i = 0; i < ring.count; i += 1) {
    if (Math.round((Math.atan2(ring.getX(i), ring.getZ(i)) / TAU) * 24) % 2) ring.setXYZ(i, ring.getX(i) * 0.8, ring.getY(i), ring.getZ(i) * 0.8);
  }
  const fluted = shaft.toNonIndexed();
  fluted.computeVertexNormals();
  pile.put(m.newel, fluted, [x, (LEVEL + DECK2 + 1.0) / 2, z], [0, 0, 0], [0.072, DECK2 + 1.0 - LEVEL, 0.072]);
  const collar = new THREE.LatheGeometry([[0.07, -0.08], [0.08, -0.035], [0.104, 0], [0.08, 0.035], [0.07, 0.08]].map(([r, h]) => new THREE.Vector2(r, h)), 10);
  for (let i = 1; i < steps; i += 4) pile.put(m.brass, collar, [x, LEVEL + (i + 0.5) * rise, z]);
  pile.put(m.brass, new THREE.CylinderGeometry(0.1, 0.17, 0.12, 10), [x, LEVEL + 0.06, z]);
  pile.put(m.brass, BALL, [x, DECK2 + 1.08, z], [0, 0, 0], [0.11, 0.11, 0.11]);
  const rail = [];
  for (let i = 0; i < steps; i += 1) {
    const a = end - (steps - 1 - i) * step;
    const y = LEVEL + (i + 1) * rise;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    pile.put(m.case, WEDGE, [x, y - 0.03, z], [0, a, 0], [reach, 0.05, reach]);
    pile.put(m.rail, SLIM, [x + s * (reach - 0.05), y + 0.45, z + c * (reach - 0.05)], [0, 0, 0], [0.012, 0.9, 0.012]);
    rail.push(new THREE.Vector3(x + s * (reach - 0.05), y + 0.92, z + c * (reach - 0.05)));
  }
  pile.put(m.case, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 64, 0.03, 5), [0, 0, 0]);
  // The landing at the top, out to the gallery's edge.
  const edge = Z0 + LEDGE;
  pile.put(m.case, CUBE, [x, DECK2 - 0.04, (z + edge) / 2 - 0.1], [0, 0, 0], [1.0, 0.08, z - edge + 0.2]);
}

// The further aisle beyond the arch in the east wall: shelves of books down both sides under a
// round vault, arched across every two metres with a lamp hung from each arch, running on
// `LONG` metres to a round window of light. Drawn in its own materials, lit warmer than the room.
function farAisle(room, m) {
  const group = new THREE.Group();
  group.name = 'tardis-library-aisle';
  room.add(group);
  const pile = heap(group);
  const books = spines();
  const z = FAR.z;
  const r = WIDE + DEEP;
  const a = m.aisle;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(LONG, r * 2).rotateX(-Math.PI / 2), a.floor);
  floor.position.set(X1 + LONG / 2, LEVEL + 0.004, z);
  group.add(floor);
  const tall = 2.3;
  shelving(pile, books, a.wood, { at: [X1 + LONG, z + r], n: [0, -1], length: LONG }, LEVEL, LEVEL + tall, 8, []);
  shelving(pile, books, a.wood, { at: [X1, z - r], n: [0, 1], length: LONG }, LEVEL, LEVEL + tall, 8, []);
  for (const side of [-1, 1]) pile.put(a.wood, CUBE, [X1 + LONG / 2, LEVEL + tall / 2, z + side * (r + 0.02)], [0, 0, 0], [LONG, tall, 0.04]);
  pile.put(a.vault, new THREE.CylinderGeometry(r, r, LONG, 18, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), [X1 + LONG / 2, LEVEL + tall, z]);
  for (let x = X1 + 0.6; x < X1 + LONG; x += 2) {
    const far = x > X1 + 1;                         // the first rib's lamps are left out: the room's own light reaches there
    pile.put(a.rib, new THREE.TorusGeometry(r - 0.04, 0.08, 4, 18, Math.PI).rotateY(Math.PI / 2), [x, LEVEL + tall, z]);
    for (const side of [-1, 1]) pile.put(a.rib, CUBE, [x, LEVEL + tall / 2, z + side * (WIDE + 0.03)], [0, 0, 0], [0.18, tall, 0.08]);
    if (!far) continue;
    // A small warm lamp on each rib's pier, both sides, so the aisle reads as a tunnel of books
    // lit low and amber all the way down (the target's), and their light on the floor between.
    for (const side of [-1, 1]) {
      pile.put(a.lamp, SHADE, [x, LEVEL + 1.85, z + side * (WIDE - 0.06)]);
      glow(group, '#FFA850', 0.32, x, LEVEL + 1.85, z + side * (WIDE - 0.14), 0.55);
    }
    pile.put(a.lamp, DISC.clone().rotateX(Math.PI / 2), [x + 1, LEVEL + tall + r - 0.06, z], [0, 0, 0], [0.12, 1, 0.12]);
    glow(group, '#FFA850', 0.4, x + 1, LEVEL + tall + r - 0.2, z, 0.5);
    pile.put(a.pool, DISC.clone().rotateX(-Math.PI / 2), [x, LEVEL + 0.01, z], [0, 0, 0], [1.1, 1, 1.1]);
  }
  // A round table a little way down the aisle, with a globe of Gallifrey on its stand and an orrery.
  const [tx, tz] = [X1 + 5.6, z - 0.6];
  const brass = wear(m.brass.clone(), { ...m.brass.userData.wearWith, ship: 'tardis-aisle' });
  pile.put(a.wood, new THREE.CylinderGeometry(0.5, 0.5, 0.04, 20), [tx, LEVEL + 0.76, tz]);
  pile.put(a.wood, POST, [tx, LEVEL + 0.38, tz], [0, 0, 0], [0.05, 0.74, 0.05]);
  pile.put(a.wood, new THREE.CylinderGeometry(0.08, 0.3, 0.06, 12), [tx, LEVEL + 0.03, tz]);
  orrery(pile, { ...m, brass, oak: a.wood }, [tx + 0.22, LEVEL + 0.78, tz + 0.12]);
  pile.put(a.wood, new THREE.CylinderGeometry(0.09, 0.11, 0.04, 14), [tx - 0.2, LEVEL + 0.8, tz - 0.1]);
  pile.put(brass, POST, [tx - 0.2, LEVEL + 0.87, tz - 0.1], [0, 0, 0], [0.012, 0.1, 0.012]);
  pile.put(brass, new THREE.TorusGeometry(0.2, 0.008, 3, 24, Math.PI * 1.2), [tx - 0.2, LEVEL + 1.12, tz - 0.1], [0, 0, 0.2]);
  const world = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, drawGlobe), roughness: 0.45 }));
  world.position.set(tx - 0.2, LEVEL + 1.12, tz - 0.1);
  world.rotation.z = 0.41;
  group.add(world);
  // The far end: a wall, and the round window in it full of light.
  pile.put(a.wood, new THREE.CircleGeometry(r, 18, 0, Math.PI).rotateY(-Math.PI / 2), [X1 + LONG - 0.02, LEVEL + tall, z]);
  pile.put(a.wood, CUBE, [X1 + LONG - 0.02, LEVEL + tall / 2, z], [0, 0, 0], [0.04, tall, r * 2]);
  glow(group, '#FFA040', 0.8, X1 + LONG - 0.3, LEVEL + tall * 0.6, z, 0.22);   // the aisle's far end, lost in a warm haze
  // A brass rail on two posts across the arch, where the room's floor ends.
  const mouth = X1 - DEEP + 0.02;
  for (const side of [-1, 1]) pile.put(m.brass, POST, [mouth, LEVEL + 0.48, z + side * (FAR.half - 0.1)], [0, 0, 0], [0.03, 0.96, 0.03]);
  pile.put(m.brass, POST.clone().rotateX(Math.PI / 2), [mouth, LEVEL + 0.92, z], [0, 0, 0], [0.02, 0.02, FAR.half * 2 - 0.2]);
  pile.done();
  books.done(group, a.books);
  group.traverse((o) => { o.userData.aisle = true; });
  return group;
}

// Beside the arch to the further aisle: an armchair to the south of it, turned to the table, and a
// brass telescope on its tripod, aimed up at the vault.
function beside(pile, m, seats = pile) {
  // Turned to the landing (the target's), as the fireside pair are.
  armchair(seats, m, [ARMCHAIRS[2][0], ARMCHAIRS[2][1]], ARMCHAIRS[2][2]);
  const [tx, tz] = [CX + 6.7, CZ + 1.8];
  const head = [tx, LEVEL + 1.25, tz];
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + 0.4;
    strut(pile, m.brass, [tx + Math.sin(a) * 0.32, LEVEL, tz + Math.cos(a) * 0.32], head, 0.03, 0.03);
  }
  const aim = new THREE.Vector3(0.3, 0.8, -0.5).normalize();     // up and to the south, clear of the arch seen behind it
  const from = [head[0] - aim.x * 0.45, head[1] + 0.06 - aim.y * 0.45, head[2] - aim.z * 0.45];
  const to = [head[0] + aim.x * 0.6, head[1] + 0.06 + aim.y * 0.6, head[2] + aim.z * 0.6];
  strut(pile, m.brass, from, to, 0.1, 0.1, POST);
  strut(pile, m.brass, to, [to[0] + aim.x * 0.06, to[1] + aim.y * 0.06, to[2] + aim.z * 0.06], 0.11, 0.11, POST);
  strut(pile, m.brass, from, [from[0] - aim.x * 0.12, from[1] - aim.y * 0.12, from[2] - aim.z * 0.12], 0.035, 0.035, POST);
}

// An orrery on the reading table: a brass sun on its pillar, the planets on arms round it, and two
// tilted rings.
// The reading table's is `s` times the size, its sun glowing, to read from the door (the target's).
function orrery(pile, m, [x, y, z], room = null, s = 1) {
  const hub = y + 0.3 * s;
  pile.put(m.oak, new THREE.CylinderGeometry(0.13 * s, 0.15 * s, 0.04, 16), [x, y + 0.02, z]);
  if (room) pile.put(m.brass, new THREE.TorusGeometry(0.13 * s, 0.012, 4, 28).rotateX(Math.PI / 2), [x, y + 0.042, z]);
  pile.put(m.brass, POST, [x, (y + hub) / 2, z], [0, 0, 0], [0.016, hub - y, 0.016]);
  pile.put(m.orb ?? m.flame, new THREE.SphereGeometry((room ? 0.065 : 0.05) * s, 14, 10), [x, hub, z]);
  if (room && !LOW) glow(room, '#FFA838', 0.75 * s, x, hub, z, 1.1);
  for (const [r, a, size, tip] of [[0.09, 0.6, 0.012, 0.03], [0.14, 2.4, 0.018, -0.02], [0.19, 4.1, 0.022, 0.04], [0.24, 5.3, 0.016, 0]]) {
    const p = [x + Math.sin(a) * r * s, hub + tip * s, z + Math.cos(a) * r * s];
    strut(pile, m.brass, [x, hub, z], p, 0.007, 0.007);
    pile.put(m.planet, BALL, p, [0, 0, 0], [size * s, size * s, size * s]);
  }
  pile.put(m.brass, new THREE.TorusGeometry(0.21 * s, 0.008, 3, 40), [x, hub, z], [Math.PI / 2 + 0.35, 0, 0.2]);
  pile.put(m.brass, new THREE.TorusGeometry(0.17 * s, 0.008, 3, 40), [x, hub, z], [Math.PI / 2 - 0.3, 0.5, 0]);
  pile.put(m.brass, new THREE.TorusGeometry(0.26 * s, 0.01, 3, 44).rotateX(Math.PI / 2), [x, hub - 0.02, z]);
}

///////////////
// Building it
///////////////

// The room's fill, warm from the lamps above and the boards below, and the aisle's, warmer still,
// for the wear (storyboard/wear): what the lamps do not reach is dim and brown, not black.
palette(SHIP, { sky: new THREE.Color('#D0A060').multiplyScalar(0.55), ground: new THREE.Color('#8A5A30').multiplyScalar(0.4), ahead: new THREE.Color('#000000') });
palette('tardis-aisle', { sky: new THREE.Color('#E8A868').multiplyScalar(1.3), ground: new THREE.Color('#A86838').multiplyScalar(0.9), ahead: new THREE.Color('#000000') });
const READING = 4.2;                                // the reading lamps' light on the table and round it, when lit
const HIGH = 6.0;                                   // the chandelier's lamp, at rest

// The polish on the boards: over the floor, but for the rugs, each lamp of `lamps` ([x, y, z,
// strength]) mirrored as a soft streak drawn out toward the eye, brighter at a glancing look, and
// broken a little board by board. Added over the boards, so the lamps and the chandelier read
// reflected in them as they do in the target. Not at the lowest graphics level.
function sheen(room, lamps) {
  if (LOW) return [];
  const f = (value) => value.toFixed(3);
  const [tx, tz] = TABLE.at;
  const [cs, sn] = [Math.cos(TABLE.turn), Math.sin(TABLE.turn)];
  const rugs = [[FIRE[0] - 1.7, FIRE[1] - 3.1, FIRE[0] + 1.7, FIRE[1] - 0.7]];
  const material = new THREE.ShaderMaterial({
    uniforms: { lamps: { value: lamps.map((l) => new THREE.Vector4(...l)) } },
    vertexShader: `
      varying vec3 seen;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        seen = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec4 lamps[${lamps.length}];
      varying vec3 seen;
      float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        ${rugs.map(([x0, z0, x1, z1]) => `if (seen.x > ${f(x0)} && seen.x < ${f(x1)} && seen.z > ${f(z0)} && seen.z < ${f(z1)}) discard;`).join('\n        ')}
        // The table's rug, turned with the table.
        vec2 onRug = seen.xz - vec2(${f(tx)}, ${f(tz)});
        if (abs(onRug.x * ${f(cs)} - onRug.y * ${f(sn)}) < ${f(RUG[0])} && abs(onRug.x * ${f(sn)} + onRug.y * ${f(cs)}) < ${f(RUG[1])}) discard;
        vec3 v = normalize(cameraPosition - seen);
        vec3 r = vec3(-v.x, v.y, -v.z);
        vec2 across = normalize(vec2(-r.z, r.x));
        float lit = 0.0;
        for (int i = 0; i < ${lamps.length}; i++) {
          vec3 t = normalize(lamps[i].xyz - seen);
          float side = dot(t.xz, across);
          float up = t.y - r.y;
          lit += lamps[i].w * exp(-side * side / 0.0005) * exp(-up * up / 0.025);
        }
        float course = floor(seen.z * 6.25);
        float board = 0.55 + 0.45 * hash(vec2(floor(seen.x * 1.4 + hash(vec2(course, 3.0)) * 7.0), course));
        board *= mix(0.7, 1.0, smoothstep(0.0, 0.08, abs(fract(seen.z * 6.25) - 0.5) * 2.0 - 0.78));   // darker in the seams
        // As polish does: strong at a glancing look down the room, next to nothing looking down
        // at the boards at one's feet.
        float glance = 0.08 + 2.0 * pow(1.0 - v.y, 4.0);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.32) * lit * board * glance * 2.2, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(-Math.PI / 2), material);
  mesh.position.set(CX, LEVEL + 0.006, CZ);
  mesh.renderOrder = 2;
  mesh.name = 'tardis-library-sheen';
  room.add(mesh);
  return [mesh];
}

// A canvas's material, its pattern repeated `across` by `down` times over its face.
function tiled(draw, w, h, across, down, how = {}) {
  const map = canvasTex(w, h, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(across, down);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.72, ...how });
}

// Brass balusters, turned, between two rails, on nothing: the pierced face of the upper gallery's
// balustrade, BALUSTERS metres of it.
function drawLattice(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const brass = pen.createLinearGradient(0, 0, 0, h);
  brass.addColorStop(0, '#E8C878');
  brass.addColorStop(1, '#8A6428');
  pen.fillStyle = brass;
  pen.fillRect(0, 0, w, h * 0.05);
  pen.fillRect(0, h * 0.94, w, h * 0.06);
  for (let k = 0; k < 10; k += 1) {
    const x = (w * (k + 0.5)) / 10;
    pen.fillRect(x - w * 0.006, 0, w * 0.012, h);
    for (const at of [0.25, 0.5, 0.75]) {
      pen.beginPath();
      pen.ellipse(x, h * at, w * 0.016, h * 0.03, 0, 0, TAU);
      pen.fill();
    }
  }
  pen.strokeStyle = '#C8A050';
  pen.lineWidth = w * 0.006;
  for (let k = 0; k < 10; k += 1) {
    pen.beginPath();
    pen.arc((w * (k + 1)) / 10, h * 0.5, w * 0.03, 0, TAU);
    pen.stroke();
  }
}

// The reading table's hide: green leather, mottled where hands have worn it, finely creased, with
// a broad gold band, a fine line inside it, a run of tooled lozenges between and a fan in each corner.
function drawHide(pen, w, h) {
  const rand = dice(41);
  pen.fillStyle = '#1C5234';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 150; k += 1) {
    const [x, y, r] = [rand() * w, rand() * h, 40 + rand() * 130];
    const patch = pen.createRadialGradient(x, y, 0, x, y, r);
    patch.addColorStop(0, rand() < 0.5 ? 'rgba(62,122,76,0.2)' : 'rgba(6,28,16,0.24)');
    patch.addColorStop(1, 'rgba(20,60,36,0)');
    pen.fillStyle = patch;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  pen.lineWidth = 1;
  for (let k = 0; k < 2600; k += 1) {
    const [x, y, a] = [rand() * w, rand() * h, rand() * TAU];
    pen.strokeStyle = rand() < 0.5 ? 'rgba(4,20,10,0.3)' : 'rgba(120,170,120,0.12)';
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    pen.stroke();
  }
  const gold = '#E0B458';
  pen.strokeStyle = gold;
  for (const [inset, wide] of [[14, 9], [62, 4]]) {
    pen.lineWidth = wide;
    pen.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }
  pen.fillStyle = gold;
  const lozenge = (x, y) => {
    pen.beginPath();
    pen.moveTo(x - 11, y);
    pen.lineTo(x, y - 11);
    pen.lineTo(x + 11, y);
    pen.lineTo(x, y + 11);
    pen.fill();
  };
  for (let x = 40; x <= w - 40; x += (w - 80) / 44) for (const y of [39, h - 39]) lozenge(x, y);
  const down = Math.round((h - 80) / 33);
  for (let k = 1; k < down; k += 1) for (const x of [39, w - 39]) lozenge(x, 40 + ((h - 80) * k) / down);
  pen.lineWidth = 3;
  for (const [x, y, from] of [[62, 62, 0], [w - 62, 62, Math.PI / 2], [w - 62, h - 62, Math.PI], [62, h - 62, -Math.PI / 2]]) {
    for (const r of [34, 58, 82]) {
      pen.beginPath();
      pen.arc(x, y, r, from, from + Math.PI / 2);
      pen.stroke();
    }
  }
}

// A rug's fringe: a woven band along the top, and tassels hanging from it, each a knot and its
// strands, on nothing.
function drawFringe(pen, w, h) {
  const rand = dice(29);
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#C8B088';
  pen.fillRect(0, 0, w, h * 0.16);
  const tassels = 110;
  for (let k = 0; k < tassels; k += 1) {
    const x = (w * (k + 0.5)) / tassels;
    pen.strokeStyle = ['#E8D6B0', '#D8C094', '#C4A878'][Math.floor(rand() * 3)];
    pen.lineWidth = 1.8;
    for (const spread of [-1, 0, 1]) {
      pen.beginPath();
      pen.moveTo(x, h * 0.1);
      pen.lineTo(x, h * 0.34);
      pen.lineTo(x + spread * 2.6 + (rand() - 0.5) * 2, h * (0.84 + rand() * 0.14));
      pen.stroke();
    }
    pen.beginPath();
    pen.arc(x, h * 0.32, 2.6, 0, TAU);
    pen.fillStyle = '#EAD8B4';
    pen.fill();
  }
}

// A glowing roundel's face: warm white in the middle to amber at its rim, a ring inside the rim.
function drawLampFace(pen, w, h) {
  const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  // Warm amber, as the target's: a pale gold heart, not a white one, deepening to the rim.
  light.addColorStop(0, '#FFD89A');
  light.addColorStop(0.4, '#FFBC60');
  light.addColorStop(0.75, '#D9862E');
  light.addColorStop(1, '#6A3812');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(120,70,20,0.6)';
  pen.lineWidth = w * 0.03;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.38, 0, TAU);
  pen.stroke();
}

export function build({ scene, zones, mats }) {
  const room = zones.library;
  const m = {
    ...mats,
    wood: std('#40291A', { rough: 0.7 }),
    trim: std('#7A4A22', { rough: 0.5, metal: 0.1 }),
    panel: std('#2E1A0E', { rough: 0.8, side: THREE.DoubleSide }),
    soffit: new THREE.MeshStandardMaterial({ map: canvasTex(LOW ? 256 : 768, LOW ? 256 : 768, drawPanels), roughness: 0.42 }),   // the galleries' undersides
    case: tiled(drawGrain, LOW ? 128 : 512, LOW ? 64 : 256, 1, 1, { roughness: 0.34, color: '#B48A68', emissive: '#FFC08A', emissiveIntensity: LOW ? 0.2 : 0.1 }),   // the shelves' polished mahogany, warm in its own shade
    rail: std('#96682A', { rough: 0.2, metal: 0.85, flat: false, emissive: '#5A3410', ei: 0.18 }),   // the balustrades' burnished brass
    heads: new THREE.MeshStandardMaterial({ map: canvasTex(LOW ? 192 : 512, LOW ? 48 : 128, drawHead), roughness: 0.4, alphaTest: 0.5 }),   // the arched heads of the shelves' bays
    lunette: new THREE.MeshStandardMaterial({ map: canvasTex(LOW ? 512 : 1280, LOW ? 128 : 320, (pen, w, h) => frescoed(pen, w, h, w / (WELL.z1 - WELL.z0))), roughness: 0.6 }),
    vault: new THREE.MeshStandardMaterial({ roughness: 0.55 }),   // its painting is drawn once its ribs stand (vault())
    rib: tiled(drawPatina, 512, 512, 1, 1, { roughness: 0.34, metalness: 0.55, emissive: '#FFE0A0', emissiveIntensity: 0.14 }),   // old bronze gone to verdigris, catching the coffers' light
    oak: std('#7A4A26', { rough: 0.55 }),
    leather: std('#1E4A2C', { rough: 0.6 }),
    ladder: std('#8A5028', { rough: 0.34, emissive: '#5A3014', ei: 0.42 }),   // waxed oak, not black against the shelves
    newel: std('#8E6230', { rough: 0.3, metal: 0.7, flat: false }),
    chair: std(LOW ? '#5A1A14' : '#FFFFFF', { rough: 0.45, flat: false }),
    marble: std('#4A2E1A', { rough: 0.45, metal: 0.25 }),       // the fire's surround: dark polished wood with a bronze sheen, not pale stone
    soot: std('#140C08', { rough: 1 }),
    log: std('#3A2414', { rough: 1, emissive: '#FF5A10', ei: 0.25 }),
    gilt: std('#B8913E', { rough: 0.35, metal: 0.5 }),
    brass: std('#B8904A', { rough: 0.32, metal: 0.55, flat: false }),
    iron: std('#2C2622', { rough: 0.5, metal: 0.3, flat: false }),
    redBook: std('#8A2A1C', { rough: 0.55 }),
    greenBook: std('#2A5A3A', { rough: 0.55 }),
    blueBook: std('#2A4470', { rough: 0.55 }),
    tanBook: std('#9A6A38', { rough: 0.55 }),
    paper: std('#E8DCC0', { rough: 0.9 }),
    china: std('#F4F0E8', { rough: 0.3 }),
    tea: std('#5A2A10', { rough: 0.2 }),
    glass: std('#BFE0E8', { rough: 0.1, opacity: 0.25 }),
    shade: std('#2A8A4C', { rough: 0.25, emissive: '#3AB060', ei: 0.7, side: THREE.DoubleSide }),
    planet: std('#5A7AA8', { rough: 0.4, metal: 0.2, flat: false }),
    bulb: basic('#FFE6B0'),
    reader: basic('#FFE6B0'),
    flame: basic('#FFF4D8'),
    drop: basic('#FFE2A8'),                          // the chandelier's crystal drops, catching its candles
    orb: basic('#FFAA40'),                          // the orrery's sun, amber
    wax: std('#F2E8D0', { rough: 0.6, emissive: '#FFB060', ei: 0.25 }),
    sconce: basic('#FFC877'),
    coffer: new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, drawLampFace), color: '#F2B878', toneMapped: false }),
    lattice: new THREE.MeshStandardMaterial({ map: canvasTex(256, 192, drawLattice), color: '#FFFFFF', roughness: 0.35, metalness: 0.55, alphaTest: 0.5, side: THREE.DoubleSide }),
    reveal: std('#3E2414', { rough: 0.7, side: THREE.DoubleSide }),
    vial: basic('#1A2A3A'),
    liquidGold: basic('#FFC24A'),
    liquidBlue: basic('#5ADCFF'),
    liquidRose: basic('#FF8A9A'),
    books: new THREE.MeshStandardMaterial({ map: canvasTex(2048, 2048, drawBooks), roughness: 0.8, vertexColors: true }),
    floor: tiled(drawBoards, 1024, 1024, (X1 - X0) / 1.6, (Z1 - Z0) / 1.6, { roughness: 0.3, color: '#C49C7A' }),
    rug: new THREE.MeshStandardMaterial({ map: canvasTex(480, 680, drawRug), roughness: 0.95 }),
    carpet: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1640, drawPersian), roughness: 0.95 }),
  };
  m.lattice.map.wrapS = THREE.RepeatWrapping;
  // The wing chairs' buttoned oxblood leather; plain at the lowest graphics level.
  if (!LOW) {
    m.chair.map = canvasTex(256, 256, drawButtoned);
    m.chair.map.wrapS = THREE.RepeatWrapping;
    m.chair.map.wrapT = THREE.RepeatWrapping;
    m.chair.map.repeat.set(2, 2);
  }
  // The light the lit floor and shelves throw back up under the lowest gallery. Not at the
  // lowest graphics level.
  if (!LOW) {
    m.soffit.emissiveMap = m.soffit.map;
    m.soffit.emissive.set('#FFC890');
    m.soffit.emissiveIntensity = 0.3;
  }
  // The spines lit warm from the top shelf to the bottom, as the target's are, under the galleries
  // too: their own colours given back as a fill. Not at the lowest graphics level.
  if (!LOW) {
    // Seen along the walls at a glancing angle: filtered so the spines and the boards stay sharp.
    m.books.map.anisotropy = 8;
    m.floor.map.anisotropy = 8;
    m.books.emissiveMap = canvasTex(2048, 2048, (pen, w, h) => drawBooks(pen, w, h, true));   // the gilt brighter than the leather
    m.books.emissive.set('#FFC890');
    m.books.emissiveIntensity = 0.42;
    // The rugs' dyes and the boards' grain keep their own colours away from the lamps.
    for (const [material, tint, fill] of [[m.carpet, '#FFE0C8', 0.34], [m.rug, '#FFD8B4', 0.22], [m.floor, '#E8B080', 0.16]]) {
      material.emissiveMap = material.map;
      material.emissive.set(tint);
      material.emissiveIntensity = fill;
    }
  }
  // The painted vault gives back the coffers' light at every level, or it is a dark lid.
  m.vault.emissive.set('#FFD0A0');
  m.vault.emissiveIntensity = 0.34;
  m.lunette.map.wrapS = m.lunette.map.wrapT = THREE.RepeatWrapping;
  m.lunette.map.repeat.set(1 / (WELL.z1 - WELL.z0), 1 / ((WELL.z1 - WELL.z0) / 4));   // its face is measured in metres
  m.lunette.emissiveMap = m.lunette.map;
  m.lunette.emissive.set('#FFD0A0');
  m.lunette.emissiveIntensity = 0.34;
  m.soffit.map.wrapS = THREE.RepeatWrapping;
  m.heads.map.wrapS = THREE.RepeatWrapping;
  m.heads.emissiveMap = m.heads.map;
  m.heads.emissive.set('#FFC890');
  m.heads.emissiveIntensity = 0.28;
  if (LOW) {                                        // nothing else lights the galleries' undersides there
    m.soffit.emissiveMap = m.soffit.map;
    m.soffit.emissive.set('#FFC890');
    m.soffit.emissiveIntensity = 0.3;
  }
  m.aisle = {
    wood: std('#3E2414', { rough: 0.7 }),
    vault: std('#3A2414', { rough: 0.75, flat: false, side: THREE.DoubleSide, emissive: '#3A2010', ei: 0.5 }),
    rib: std('#5E6A48', { rough: 0.45, metal: 0.45, flat: false, emissive: '#4A4A22', ei: 0.5 }),   // each arch down the aisle catching its lamps
    books: new THREE.MeshStandardMaterial({ map: m.books.map, roughness: 0.8, vertexColors: true }),
    floor: tiled(drawBoards, 1024, 1024, LONG / 1.6, ((WIDE + DEEP) * 2) / 1.6, { roughness: 0.42, color: '#A08068' }),
    lamp: basic('#E89048'),
    pool: new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (pen, w, h) => { const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,190,120,0.22)'); g.addColorStop(1, 'rgba(255,200,130,0)'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    window: basic('#9A6434'),                        // dim amber at the far end, not a glare through the arch
  };
  // Worn and filled: the wood and leather a little grimed and the brass and boards polished to
  // mirror the room's lamps, at the room's own fill; at the lowest graphics level none of it.
  const worn = (material, how = {}) => wear(material, { ship: SHIP, room: 'room', ahead: 0, tint: '#FFE8D0', dirt: '#20140A', scale: 2, grime: 0.35, chips: 0, relief: 0.2, contrast: 1.2, mirror: 0.12, low: 0.5, under: 1.0, ...how });
  for (const name of ['wood', 'trim', 'panel', 'oak', 'soot', 'iron', 'redBook', 'greenBook', 'blueBook', 'tanBook', 'paper', 'reveal', 'planet', 'wax']) worn(m[name]);
  worn(m.vault, { grime: 0.25, low: 0, mirror: 0.2 });
  worn(m.lunette, { grime: 0.25, low: 0, mirror: 0.2 });
  worn(m.soffit, { grime: 0.2, relief: 0.15, mirror: 0.3, low: 0 });
  worn(m.heads, { grime: 0.15, relief: 0, mirror: 0.2, low: 0 });
  worn(m.case, { grime: 0.25, relief: 0.15, mirror: 0.35 });
  worn(m.rail, { grime: 0.15, mirror: 1, relief: 0.05 });
  worn(m.rib, { grime: 0.45, mirror: 0.5, low: 0 });
  for (const material of [m.case, m.rib]) material.emissiveMap = material.map;
  worn(m.chair, { grime: 0.25, mirror: 0.25, relief: 0.35 });
  worn(m.leather, { grime: 0.3, mirror: 0.2 });
  worn(m.ladder, { grime: 0.3, mirror: 0.25 });
  worn(m.newel, { grime: 0.35, mirror: 0.75, relief: 0.1 });
  worn(m.marble, { grime: 0.2, mirror: 0.3 });
  worn(m.gilt, { grime: 0.25, mirror: 0.7, relief: 0.1 });
  worn(m.brass, { grime: 0.2, mirror: 0.8, relief: 0.1 });
  worn(m.lattice, { grime: 0.2, mirror: 0.6, relief: 0, low: 0 });
  worn(m.books, { grime: 0.2, relief: 0, mirror: 0.05, low: 0.3 });
  worn(m.rug, { grime: 0.25, relief: 0.3, mirror: 0, low: 0 });
  worn(m.carpet, { grime: 0.3, relief: 0.3, mirror: 0, low: 0 });
  worn(m.floor, { grime: 0.3, relief: 0, mirror: 0.35, low: 0 });
  const aisled = (material, how = {}) => worn(material, { ship: 'tardis-aisle', ...how });
  for (const name of ['wood', 'books']) aisled(m.aisle[name], { low: 0 });
  aisled(m.aisle.vault, { grime: 0.5, low: 0 });
  aisled(m.aisle.rib, { grime: 0.45, mirror: 0.35, low: 0 });
  aisled(m.aisle.floor, { grime: 0.3, relief: 0.15, mirror: 0.35, low: 0 });

  m.pools = pools('#FFDCAE');
  m.warm = pools('#FF9A44');                        // the sconces' on the books: amber, or it lies on them as haze
  m.lamps = [];                                     // the lowest gallery's lamps, for the boards to mirror
  const pile = heap(room);
  const books = spines();
  shell(room, pile, books, m);
  gallery(pile, m, DECK, false, room);
  gallery(pile, m, DECK2, true);
  vault(room, pile, m);
  shelfStair(pile, m);
  standingLadder(pile, m);
  spiral(pile, m);
  readingStand(pile, m);
  stacks(room, pile, books, m);
  // The reading table and all on it and round it, turned as plan.js turns it.
  const desk = new THREE.Group();
  desk.position.set(TABLE.at[0], 0, TABLE.at[1]);
  desk.rotation.y = TABLE.turn;
  room.add(desk);
  const onDesk = heap(desk);
  // The hand-built table, chairs, piles of books and armchairs: above the lowest graphics level
  // each set is its own group, a stand-in that goes once the modelled piece is read (furnish());
  // at it, they are the room's own and nothing is read.
  const standIn = (parent, name) => {
    if (LOW) return null;
    const group = new THREE.Group();
    group.name = 'tardis-library-standin-' + name;
    parent.add(group);
    return { pile: heap(group), group };
  };
  const stands = { table: standIn(desk, 'table'), chairs: standIn(desk, 'chairs'), books: standIn(desk, 'books'), armchairs: standIn(room, 'armchairs') };
  const cover = readingTable(desk, onDesk, m, LOW ? {} : { table: stands.table.pile, chairs: stands.chairs.pile, books: stands.books.pile });
  orrery(onDesk, m, [1.3, BOARD, 0.02], desk, 1.6);
  onDesk.done();
  const fire = fireplace(room, pile, m);
  fireside(room, pile, m, stands.armchairs?.pile);
  beside(pile, m, stands.armchairs?.pile);
  encyclopedia(room, pile, m);
  const hung = greatChandelier(room, pile, m);
  const lit = sconces(room, pile, m);
  pointer(room, pile, m);
  pile.done();
  for (const stand of Object.values(stands)) stand?.pile.done();
  books.done(room, m.books);
  // The rug, its length along the table's, a metre past its ends and more past its sides.
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(RUG[0] * 2, RUG[1] * 2).rotateX(-Math.PI / 2), m.carpet);
  rug.position.set(0, LEVEL + 0.008, 0);
  rug.name = 'tardis-library-rug';
  desk.add(rug);
  // The table's top: green hide, mottled and creased, tooled round its edge in gold and polished.
  if (!LOW) {
    const hide = canvasTex(1536, Math.round((1536 * (TABLE.half[1] * 2 - 0.24)) / (TABLE.half[0] * 2 - 0.24)), drawHide);
    hide.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(TABLE.half[0] * 2 - 0.24, TABLE.half[1] * 2 - 0.24).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: hide, emissiveMap: hide, emissive: '#FFFFFF', emissiveIntensity: 0.1, roughness: 0.32, metalness: 0.05, envMap: m.brass.envMap ?? null, envMapIntensity: 0.3 }));
    top.position.set(0, BOARD + 0.005, 0);
    top.name = 'tardis-library-hide';
    desk.add(top);
  }
  // Its fringe: knotted cream wool off both its short ends, lying on the boards.
  if (!LOW) {
    const wool = canvasTex(1024, 64, drawFringe);
    const strands = new THREE.MeshStandardMaterial({ map: wool, emissiveMap: wool, emissive: '#FFD8A8', emissiveIntensity: 0.14, color: '#C8AA80', roughness: 0.95, alphaTest: 0.4 });
    for (const end of [-1, 1]) {
      const fringe = new THREE.Mesh(new THREE.PlaneGeometry(RUG[1] * 2, 0.15).rotateX(-Math.PI / 2), strands);
      fringe.rotation.y = end * Math.PI / 2;
      fringe.position.set(end * (RUG[0] + 0.07), LEVEL + 0.009, 0);
      fringe.name = 'tardis-library-fringe';
      desk.add(fringe);
    }
  }
  farAisle(room, m);
  const climb = ladder(room, m);
  const ball = globe(desk, m);
  const lamps = [[-0.3, -0.3], [0.4, -0.28]].map(([dx, dz]) => bankersLamp(desk, m, [dx, BOARD, dz]));
  // Where the lamps stand in the room's own frame (the desk's matrix, not the world's).
  desk.updateMatrix();
  const lampAt = lamps.map(({ group }) => group.position.clone().applyMatrix4(desk.matrix));
  lamps[0].group.name = 'tardis-library-lamp';

  // Three lamps: the chandelier's, the reading lamps' and the fire's.
  const high = new THREE.PointLight('#FFD49A', HIGH, 26, 1);
  high.position.set(...hung);
  room.add(high);
  const reading = new THREE.PointLight('#FFE0A0', READING, 7, 1);
  reading.position.set(TABLE.at[0], BOARD + 0.9, TABLE.at[1]);
  room.add(reading);
  const hearth = new THREE.PointLight('#FF8A3A', 1.4, 9, 1);
  hearth.position.set(...fire.light);
  room.add(hearth);
  // The room's shade in its creases and corners, baked from its own surfaces, but for the ladder
  // that rolls and the globe that spins; the further aisle is lit as it is.
  // The light the lamps throw: the chandelier's on the boards under it, the reading lamps' on the
  // table and round it, each stack's lamp down its end and on the floor before it, the fire's.
  m.pools.put([hung[0], LEVEL + 0.014, hung[2]], [0, 1, 0], 9, 9, 'round', 0.14);
  // A warm pool on the leather under each lamp, and the light round the table on the rug.
  for (const at of lampAt) m.pools.put([at.x, BOARD + 0.008, at.z], [0, 1, 0], 1.4, 1.4, 'round', 3.0);
  m.pools.put([TABLE.at[0], LEVEL + 0.016, TABLE.at[1]], [0, 1, 0], 6.2, 6.2, 'round', 0.26);
  for (const { at: [sx, sz], half: [, hz] } of STACKS) {
    m.pools.put([sx, LEVEL + 1.55, sz + hz + 0.066], [0, 0, 1], 1.1, 1.8, 'fall', 0.35);
    m.pools.put([sx, LEVEL + 0.016, sz + hz + 0.9], [0, 1, 0], 1.8, 1.8, 'round', 0.15);
  }
  const ember = pools('#FF8A3A');
  ember.put([FIRE[0], LEVEL + 0.016, FIRE[1] - 1.6], [0, 1, 0], 3.4, 2.6, 'round', 0.45);
  // The boards' polish: the chandelier, its candles, the reading lamps, the sconces and the
  // gallery's lamps each a streak of light in them toward the eye.
  const shine = sheen(room, [
    [...hung, 1.8],
    ...Array.from({ length: 8 }, (_, k) => [hung[0] + Math.sin((k / 8) * TAU) * 1.35, hung[1] + 0.9, hung[2] + Math.cos((k / 8) * TAU) * 1.35, 0.35]),
    ...lampAt.map((at) => [at.x, BOARD + 0.43, at.z, 0.9]),
    ...lit.map((at) => [...at, 0.5]),
    ...m.lamps.map((at) => [...at, 0.25]),
  ]);
  const painted = [...m.pools.done(room), ...m.warm.done(room), ...ember.done(room), ...shine];
  occlude(room, { skip: [climb, ball, ...painted], only: (mesh) => !mesh.userData.aisle, cell: 0.08 });
  cheaperLamps(room);
  const parts = { ball, climb, lamps, reading, hearth, fire, dark: false, high, base: high.color.clone(), warm: reading.color.clone() };
  if (!LOW) furnish(scene, desk, room, stands, m, parts, cover);
  if (!LOW) pictures(scene, m);
  return parts;
}

// The fire flickers, and the reading lamps are as the switch left them. The ceiling's lamp and
// the reading lamps' light go red with each stroke of the cloister bell.
///////////////
// The modelled pieces (props/)
///////////////

// How each modelled piece is lit: its own colour laid on again as a little light of its own, and
// the room's lamps in its brass and polish as the brass mirrors them. No wear over them, no lamps.
const PROP_FILL = { table: 0.3, chair: 0.4, armchair: 0.26, globe: 0.42, lamp: 0, books: 0.2 };
const PROP_SHINE = { table: 0.75, chair: 0.75, armchair: 0.6, globe: 0.8, lamp: 1.1, books: 0.2 };
const SHADE_GLOW = 1.5;                             // the green shade's own light at full, as the reading lamps' switch sets it
const CHAIR_TALL = 1.0;                             // metres to the top of a chair's back, as the hand-built one
const ARMCHAIR_REACH = 0.62;                        // metres from an armchair's middle to its farthest corner: inside its block's 0.65
const GLOBE_TALL = 0.85;                            // metres, foot to the top of the ball, as the hand-built one
const LAMP_TALL = 0.49;                             // metres, foot to the finial
// Each pile's stack: grown, and turned on the table, its red spines toward the near side.
const BOOKS = [[0.95, 0.25 - Math.PI / 2], [0.7, -0.35 - Math.PI / 2], [0.82, 1.3 - Math.PI / 2]];

function trianglesIn(object) {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh) count += ((child.isInstancedMesh ? child.count : 1) * (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count)) / 3;
  });
  return Math.round(count);
}

// A frame taking a prop's file into its parent's frame: standing at `at`, turned to `facing` (as
// a piece drawn along x is), grown [across, up, along] in the file's own frame.
function frameOf(prop, at, facing, grow) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), facing + prop.turn), new THREE.Vector3(...grow));
}

// The green of a lamp's colour map and nothing else, for its shade to glow as a lit glass shade
// does; null where there is no page to draw it on.
function greenOf(map) {
  const image = map?.image;
  if (typeof document === 'undefined' || typeof ImageBitmap === 'undefined' || !(image instanceof ImageBitmap)) return null;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const pixels = pen.getImageData(0, 0, canvas.width, canvas.height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!(d[i + 1] > d[i] * 1.15 && d[i + 1] > d[i + 2] * 1.05 && d[i + 1] > 30)) d[i] = d[i + 1] = d[i + 2] = 0;
  }
  pen.putImageData(pixels, 0, 0);
  const glowing = new THREE.CanvasTexture(canvas);
  glowing.flipY = false;
  glowing.wrapS = glowing.wrapT = THREE.RepeatWrapping;
  glowing.colorSpace = THREE.SRGBColorSpace;
  return glowing;
}

// The modelled table, chairs, armchairs, globe, reading lamps and piles of books (props/) each in
// its hand-built stand-in's place, on what the plan gives it, once its file is read; the stand-in
// goes then. A file that cannot be read leaves its stand-in. The orrery, the open book and the
// telescope stay hand-built. The scene's `ready` waits for them all, and its count of the
// library's triangles is put right as each comes, so the ship's check counts what is drawn.
function furnish(scene, desk, room, stands, m, parts, cover) {
  const size = (box) => box.getSize(new THREE.Vector3());
  const lit = (material, name) => {
    if (material.userData.lit) return;
    material.userData.lit = true;
    const glows = name === 'lamp' ? greenOf(material.map) : null;
    if (glows) {
      material.emissiveMap = glows;
      material.emissive.setRGB(1, 1, 1);
      material.emissiveIntensity = SHADE_GLOW;
    } else if (material.map && PROP_FILL[name] > 0) {
      material.emissiveMap = material.map;
      material.emissive.setRGB(1, 1, 1);
      material.emissiveIntensity = PROP_FILL[name];
    }
    if (m.brass.envMap) {
      material.envMap = m.brass.envMap;
      material.envMapIntensity = PROP_SHINE[name];
    }
    material.metalness = 1;                         // the files' own metal maps say where
    material.needsUpdate = true;
  };
  // `gone`: what the models stand in for, taken out once they are in.
  const swap = (names, gone, frames) => Promise.all(names.map(loadProp)).then((props) => {
    props.forEach((prop, k) => lit(prop.material, names[k]));
    const was = gone().reduce((sum, object) => sum + trianglesIn(object), 0);
    const meshes = frames(...props);
    for (const object of gone()) {
      object.parent?.remove(object);
      object.traverse((child) => child.isMesh && child.geometry.dispose());
    }
    for (const [mesh, parent, label] of meshes) {
      mesh.name = 'tardis-library-' + label;
      parent.add(mesh);
    }
    const spent = scene?.userData?.spent;
    if (spent && spent.library !== undefined) spent.library += meshes.reduce((sum, [mesh]) => sum + trianglesIn(mesh), 0) - was;
  }).catch((error) => console.warn('library: the ' + names.join(' and ') + ' stay hand-built: ' + error.message));
  const [hx, hz] = TABLE.half;
  const table = (prop) => {
    const s = size(prop.box);
    return [[placed(prop, [frameOf(prop, [0, LEVEL, 0], 0, [(2 * hz) / s.x, (BOARD - LEVEL) / s.y, (2 * hx) / s.z])]), desk, 'table']];
  };
  const chairs = (prop) => {
    const k = CHAIR_TALL / size(prop.box).y;
    return [[placed(prop, CHAIRS.map(([x, z, turn]) => frameOf(prop, [x, LEVEL, z], turn, [k, k, k]))), desk, 'chairs']];
  };
  const armchairs = (prop) => {
    const s = size(prop.box);
    const k = ARMCHAIR_REACH / Math.hypot(s.x / 2, s.z / 2);
    return [[placed(prop, ARMCHAIRS.map(([x, z, turn]) => frameOf(prop, [x, LEVEL, z], turn, [k, k, k]))), room, 'armchairs']];
  };
  // The globe in the hand-built one's own group, which the globe's control spins.
  const globe = parts.ball.parent.parent;
  const sphere = (prop) => {
    const k = GLOBE_TALL / size(prop.box).y;
    const mesh = placed(prop, [frameOf(prop, [0, 0, 0], 0, [k, k, k])]);
    parts.ball = mesh;
    return [[mesh, globe, 'globe-model']];
  };
  // Each lamp in its own group, under its bulb and halo, which the lamps' switch works.
  const shades = () => parts.lamps.flatMap(({ group, bulb, halo }) => group.children.filter((child) => child !== bulb && child !== halo && !child.name.startsWith('tardis-library-lamp-')));
  const lamps = (prop) => {
    const k = LAMP_TALL / size(prop.box).y;
    for (const lamp of parts.lamps) lamp.shade = prop.material;
    return parts.lamps.map(({ group }, i) => [placed(prop, [frameOf(prop, [0, 0, 0], 0, [k, k, k])]), group, 'lamp-' + i]);
  };
  // A stack on each pile's place; the lost play's cover laid on the tallest.
  const piles = (prop) => {
    const s = size(prop.box);
    cover.position.y = BOARD + s.y * BOOKS[0][0] + 0.003;
    cover.rotation.z = BOOKS[0][1] + Math.PI / 2;     // read from the table's near side, as the stack's spines are
    return [[placed(prop, PILES.map(([x, z], i) => frameOf(prop, [x, BOARD, z], BOOKS[i][1], [BOOKS[i][0], BOOKS[i][0], BOOKS[i][0]]))), desk, 'books']];
  };
  const ready = Promise.all([
    swap(['table'], () => [stands.table.group], table),
    swap(['chair'], () => [stands.chairs.group], chairs),
    swap(['armchair'], () => [stands.armchairs.group], armchairs),
    swap(['globe'], () => [...globe.children], sphere),
    swap(['lamp'], shades, lamps),
    swap(['books'], () => [stands.books.group], piles),
  ]);
  if (scene) scene.userData.ready = Promise.all([scene.userData.ready, ready]);
}

// The rug's own picture (props/rug.jpg) laid on it in place of the painted one, above the lowest
// graphics level; until it is read, and if it cannot be, the painted one stays.
const RUG_TONE = [0.52, 0.52, 0.6];                 // the picture's colour, held under the floor round it and cooled toward the target's indigo
function pictures(scene, m) {
  const rug = loadPicture('rug.jpg').then((bitmap) => {
    if (!bitmap) return;
    const map = new THREE.Texture(bitmap);
    map.flipY = false;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;
    m.carpet.map = map;
    if (m.carpet.emissiveMap) m.carpet.emissiveMap = map;
    m.carpet.color.setRGB(...RUG_TONE);
    m.carpet.needsUpdate = true;
  }).catch((error) => console.warn('library: the rug stays painted: ' + error.message));
  if (scene) scene.userData.ready = Promise.all([scene.userData.ready, rug]);
}

const RED = new THREE.Color('#FF2A18');
export function idle(t, parts, drive = {}) {
  if (!parts?.fire) return;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.high.color.copy(parts.base).lerp(RED, bell);
  parts.high.intensity = HIGH * (1 + 0.8 * bell);
  parts.reading.color.copy(parts.warm).lerp(RED, bell);
  const flicker = 0.82 + 0.1 * Math.sin(t * 11.3) + 0.06 * Math.sin(t * 6.7 + 1.3) + 0.05 * Math.sin(t * 23.1 + 0.4);
  parts.hearth.intensity = 1.4 * flicker;
  parts.fire.embers.material.opacity = 0.6 + 0.25 * flicker;
  for (const { tongue, size, phase } of parts.fire.tongues) {
    const lick = 0.8 + 0.2 * Math.sin(t * 9 + phase) + 0.1 * Math.sin(t * 17 + phase * 2);
    tongue.scale.set(size * (0.9 + 0.1 * Math.sin(t * 5 + phase)), size * lick, size);
  }
}

// What can be worked in the library: the globe spins, the ladder rolls along its rail, and the
// reading lamps switch off and on.
export const controls = [
  {
    id: 'library-globe',
    part: 'tardis-library-globe',
    label: 'Globe of Gallifrey',
    seconds: 2.4,
    move(p, parts, state) {
      const ease = 1 - (1 - p) ** 3;
      parts.ball.rotation.y = (state.count - 1 + ease) * TAU * 1.5;
    },
  },
  {
    id: 'library-ladder',
    part: 'tardis-library-ladder',
    label: 'Library ladder',
    seconds: 2.2,
    move(p, parts, state) {
      const ease = p * p * (3 - 2 * p);
      const [a, b] = state.on ? [LADDER.x[1], LADDER.x[0]] : LADDER.x;
      parts.climb.position.x = a + (b - a) * ease;
    },
  },
  {
    id: 'library-lamp',
    part: 'tardis-library-lamp',
    label: 'Reading lamp',
    seconds: 0.3,
    move(p, parts, state) {
      const lit = state.on ? 1 - p : p;
      parts.reading.intensity = READING * lit;
      for (const lamp of parts.lamps) {
        lamp.halo.material.opacity = (lamp.halo.userData.full ?? 0.55) * lit;
        lamp.bulb.material.color.setScalar(0.25 + 0.75 * lit);
        lamp.shade.emissiveIntensity = 0.08 + (SHADE_GLOW - 0.08) * lit;
      }
    },
  },
];
