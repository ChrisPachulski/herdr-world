// The library: two storeys of books round the walls with a gallery between them, a stair and a
// rolling ladder up to it and a reading stand in its far corner, three stacks down the aisle to
// the swimming pool, the long reading table with its green lamps and a globe of Gallifrey, two
// armchairs at the fire under a painting of Gallifrey, and the Encyclopedia Gallifreya in its jars
// by the door.
import { THREE, std, basic, canvasTex, sign, glow, text, fitFont } from '../../../../storyboard/rig.js';
import { TAU, FACE, heap, gallifreyan, drawRoundels } from '../kit.js';
import { LEVEL, LIBRARY, AREAS, DOORWAYS, SHELFSTAIR, STACKS, TABLE, SHELFLADDER, tollAt } from '../plan.js';

const [CX, CZ] = LIBRARY.at;
const X0 = CX - LIBRARY.half[0];                    // the west wall, with the door from the corridor
const X1 = CX + LIBRARY.half[0];                    // the east wall, with the fire
const Z0 = CZ - LIBRARY.half[1];                    // the south wall, with the arch to the pool
const Z1 = CZ + LIBRARY.half[1];                    // the north wall
const TOP = LEVEL + LIBRARY.tall;                   // the ceiling
const DECK = LEVEL + 3.2;                           // the gallery's floor
const LEDGE = LIBRARY.ledge;                        // how far the gallery reaches out from the walls
const DEEP = LIBRARY.deep;                          // how deep the shelves are
const BAY = 0.95;                                   // the widest a bay of shelves is
const AREA = AREAS.find((entry) => entry.id === 'library');
const DOOR = DOORWAYS.find((entry) => entry.id === 'library').at;  // the way in from the east corridor
const ARCH = DOORWAYS.find((entry) => entry.id === 'pool').at;     // the way through to the pool
const BOARD = LEVEL + 0.85;                         // the reading table's top, where the journal lies
const FIRE = [X1, TABLE.at[1]];                     // the fireplace, in the east wall in line with the table
const ENTRY = LIBRARY.entry;                        // the arch in from the corridor: half its width, where its round head starts
export const PASS = LIBRARY.pass;                   // the arch through to the pool
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const POST = new THREE.CylinderGeometry(1, 1, 1, 8);
const up = new THREE.Vector3(0, 1, 0);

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
const BINDINGS = ['#5A1A14', '#6E2418', '#7A2E1C', '#1E3A2A', '#24442E', '#2E5236', '#1A2A44', '#22305A', '#3A2414', '#5A3A1E', '#7A5A2A', '#2A2420', '#4A1E30', '#8A6A3A', '#3E4A24', '#14202E', '#6A4A30', '#A08A62', '#B09A70', '#3A1A12'];

function spine(pen, x, base, wide, tall, color, rand) {
  const top = base - tall;
  pen.fillStyle = color;
  pen.fillRect(x, top, wide, tall);
  pen.fillStyle = 'rgba(0,0,0,0.38)';
  pen.fillRect(x, top, Math.max(1, wide * 0.16), tall);
  pen.fillRect(x + wide * 0.82, top, wide * 0.18, tall);
  pen.fillStyle = 'rgba(255,236,200,0.12)';
  pen.fillRect(x + wide * 0.32, top, wide * 0.2, tall);
  const gilt = rand() < 0.6;
  if (gilt) {
    pen.fillStyle = rand() < 0.7 ? 'rgba(200,160,80,0.85)' : 'rgba(224,208,160,0.7)';
    const bands = rand() < 0.5 ? [0.06, 0.92] : [0.05, 0.08, 0.11, 0.86, 0.89, 0.92];
    for (const at of bands) pen.fillRect(x, top + tall * at, wide, Math.max(1, tall * 0.01));
  }
  const label = rand();
  if (label < 0.22) {
    pen.fillStyle = ['rgba(10,6,2,0.65)', 'rgba(110,26,18,0.8)', 'rgba(20,50,30,0.8)'][Math.floor(rand() * 3)];
    const at = 0.15 + rand() * 0.12;
    pen.fillRect(x + wide * 0.12, top + tall * at, wide * 0.76, tall * (0.1 + rand() * 0.08));
    pen.fillStyle = 'rgba(216,176,96,0.8)';
    pen.fillRect(x + wide * 0.3, top + tall * (at + 0.03), wide * 0.4, Math.max(1, tall * 0.01));
  } else if (label < 0.6) {
    pen.fillStyle = 'rgba(216,176,96,0.55)';
    const at = 0.18 + rand() * 0.2;
    const lines = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < lines; k += 1) pen.fillRect(x + wide * 0.3, top + tall * (at + k * 0.035), wide * 0.4, Math.max(1, tall * 0.008));
  }
  pen.fillStyle = 'rgba(0,0,0,0.5)';
  pen.fillRect(x + wide - 1, top, 1, tall);
}

function drawBooks(pen, w, h) {
  const rand = dice(40);
  const row = h / ATLAS.rows;
  const ppm = w / ATLAS.across;
  for (let r = 0; r < ATLAS.rows; r += 1) {
    const y0 = r * row;
    const base = y0 + row;
    const back = pen.createLinearGradient(0, y0, 0, base);
    back.addColorStop(0, '#050302');
    back.addColorStop(0.6, '#140A05');
    back.addColorStop(1, '#2A180C');
    pen.fillStyle = back;
    pen.fillRect(0, y0, w, row);
    let x = rand() * 8;
    while (x < w) {
      const kind = rand();
      if (kind < 0.035) {
        // A gap, and the book beside it leaning into it.
        const gap = (0.06 + rand() * 0.1) * ppm;
        const wide = (0.03 + rand() * 0.02) * ppm;
        const tall = (0.7 + rand() * 0.2) * row;
        pen.save();
        pen.translate(x + 2, base);
        pen.rotate(0.3 + rand() * 0.25);
        spine(pen, 0, 0, wide, tall, BINDINGS[Math.floor(rand() * BINDINGS.length)], rand);
        pen.restore();
        x += gap + wide;
        continue;
      }
      if (kind < 0.07) {
        // A few lying flat, one on another.
        const long = (0.18 + rand() * 0.08) * ppm;
        let y = base;
        for (let k = 0, count = 2 + Math.floor(rand() * 4); k < count; k += 1) {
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
      const set = rand() < 0.4 ? 3 + Math.floor(rand() * 7) : 1;
      const color = BINDINGS[Math.floor(rand() * BINDINGS.length)];
      const tall = (0.6 + rand() * 0.34) * row * 0.96;
      const wide = (0.022 + rand() * 0.035) * ppm;
      for (let k = 0; k < set && x < w; k += 1) {
        const lift = set > 1 ? 0 : (rand() - 0.5) * row * 0.06;
        spine(pen, x, base, wide, Math.min(row * 0.96, tall + lift), color, rand);
        x += wide + (rand() < 0.15 ? 1 : 0);
      }
    }
  }
}

// Oak boards, each a little different, laid in courses with their ends staggered.
function drawBoards(pen, w, h) {
  const rand = dice(11);
  const course = h / 12;
  for (let r = 0; r < 12; r += 1) {
    let x = -rand() * w * 0.5;
    while (x < w) {
      const long = w * (0.3 + rand() * 0.4);
      const tone = 56 + Math.floor(rand() * 26);
      const draw = (at) => {
        pen.fillStyle = `rgb(${tone + 30}, ${tone + 2}, ${Math.floor(tone * 0.5)})`;
        pen.fillRect(at, r * course, long, course);
        pen.strokeStyle = `rgba(40,18,6,${0.18 + rand() * 0.15})`;
        pen.lineWidth = 1;
        for (let g = 0; g < 5; g += 1) {
          const y = r * course + course * (0.15 + rand() * 0.7);
          pen.beginPath();
          pen.moveTo(at, y);
          pen.bezierCurveTo(at + long * 0.3, y + (rand() - 0.5) * 6, at + long * 0.7, y + (rand() - 0.5) * 6, at + long, y);
          pen.stroke();
        }
        pen.fillStyle = 'rgba(20,8,2,0.75)';
        pen.fillRect(at, r * course, 2, course);
      };
      draw(x);
      if (x + long > w) draw(x - w);
      x += long;
    }
    pen.fillStyle = 'rgba(20,8,2,0.8)';
    pen.fillRect(0, r * course, w, 2);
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
  pen.fillStyle = '#3A1C14';
  pen.fillRect(0, 0, w, h);
  const rand = dice(23);
  for (let k = 0; k < 14; k += 1) {
    const x = rand() * w;
    const y = h * (0.2 + rand() * 0.6);
    pen.fillStyle = k % 3 ? '#C8642A' : '#A84A20';
    for (const shift of [0, -w]) {
      pen.beginPath();
      pen.ellipse(x + shift, y, w * (0.04 + rand() * 0.08), h * (0.05 + rand() * 0.12), rand() * 3, 0, TAU);
      pen.fill();
    }
  }
  pen.fillStyle = '#F0ECE4';
  pen.fillRect(0, 0, w, h * 0.08);
  pen.fillRect(0, h * 0.93, w, h * 0.07);
  pen.fillStyle = '#FFD870';
  pen.beginPath();
  pen.arc(w * 0.3, h * 0.42, 4, 0, TAU);
  pen.fill();
  pen.strokeStyle = 'rgba(232,200,120,0.5)';
  pen.lineWidth = 1;
  for (let k = 1; k < 6; k += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * k) / 6);
    pen.lineTo(w, (h * k) / 6);
    pen.stroke();
  }
  for (let k = 0; k < 12; k += 1) {
    pen.beginPath();
    pen.moveTo((w * k) / 12, 0);
    pen.lineTo((w * k) / 12, h);
    pen.stroke();
  }
  gallifreyan(pen, w * 0.72, h * 0.5, h * 0.2, 'rgba(255,224,150,0.8)', 5);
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

// The cover of Love's Labour's Won: gilt words on blue cloth.
function drawCover(pen, w, h) {
  pen.fillStyle = '#1A2A44';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#C8A050';
  pen.lineWidth = w * 0.02;
  pen.strokeRect(w * 0.06, h * 0.05, w * 0.88, h * 0.9);
  for (const [words, y, size] of [["LOVE'S", 0.3, 0.13], ["LABOUR'S", 0.44, 0.13], ['WON', 0.58, 0.13], ['W. SHAKESPEARE', 0.82, 0.07]]) {
    text(pen, words, w / 2, h * y, { font: fitFont(pen, words, w * 0.8, Math.round(w * size), FACE, 600, 1), color: '#D8B060', align: 'center' });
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
  const rand = dice(5);
  return {
    // A face `w` by `h` with its middle at `at`, facing n ([x, z]).
    add(at, n, w, h) {
      const t = [n[1], -n[0]];                      // to the right as the face is looked at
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
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    },
  };
}

// A wall of shelves along `run` ({ at: [x, z], n: [x, z], length }: from `at`, facing n, running
// to the right as it is faced), from y0 to y1 in `rows`, leaving `gaps` ([from, to] along it).
function shelving(pile, books, wood, run, y0, y1, rows, gaps) {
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
    const bays = Math.max(1, Math.ceil(long / BAY));
    const wide = long / bays;
    const mid = (a + b) / 2;
    pile.put(wood, CUBE, spot(mid, DEEP / 2 + 0.01, y0 + plinth / 2), turn, [long, plinth, DEEP + 0.02]);
    pile.put(wood, CUBE, spot(mid, DEEP / 2 + 0.02, y1 - 0.04), turn, [long, 0.08, DEEP + 0.04]);
    for (let j = 1; j < rows; j += 1) pile.put(wood, CUBE, spot(mid, DEEP / 2, y0 + plinth + j * pitch), turn, [long, 0.028, DEEP]);
    for (let k = 0; k <= bays; k += 1) pile.put(wood, CUBE, spot(a + k * wide, DEEP / 2 + 0.01, (y0 + y1) / 2), turn, [0.05, y1 - y0, DEEP + 0.02]);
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

// Walls, floor, ceiling, and the two storeys of shelves.
function shell(room, pile, books, m) {
  const doorAt = along.west(DOOR[2]);
  const archAt = along.south(ARCH[0]);
  const fireAt = along.east(FIRE[1]);
  const walls = [
    arched(WALLS.west, LIBRARY.tall, [[doorAt, ENTRY.half, ENTRY.spring]]),
    arched(WALLS.south, LIBRARY.tall, [[archAt, PASS.half, PASS.spring]]),
    arched(WALLS.east, LIBRARY.tall, []),
    arched(WALLS.north, LIBRARY.tall, []),
  ];
  for (const geometry of walls) pile.put(m.panel, geometry, [0, 0, 0]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(-Math.PI / 2), m.floor);
  floor.position.set(CX, LEVEL + 0.004, CZ);
  room.add(floor);
  const ceiling = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(Math.PI / 2);
  pile.put(m.ceiling, ceiling, [CX, TOP, CZ]);
  for (let x = X0 + 2; x < X1 - 0.5; x += 2) pile.put(m.wood, CUBE, [x, TOP - 0.12, CZ], [0, 0, 0], [0.2, 0.24, Z1 - Z0]);
  for (let z = Z0 + 2; z < Z1 - 0.5; z += 2) pile.put(m.wood, CUBE, [CX, TOP - 0.13, z], [0, 0, 0], [X1 - X0, 0.22, 0.18]);

  // The lower storey, round the walls but for the door, the arch and the fire. The east and west
  // runs stop short of the corners, where the north and south runs turn them.
  const low = [LEVEL, DECK - 0.16];
  const inset = (run) => ({ ...run, at: [run.at[0] + run.n[1] * DEEP, run.at[1] - run.n[0] * DEEP], length: run.length - DEEP * 2 });
  shelving(pile, books, m.wood, WALLS.north, ...low, 8, []);
  shelving(pile, books, m.wood, WALLS.south, ...low, 8, [[archAt - PASS.half - 0.16, archAt + PASS.half + 0.16]]);
  shelving(pile, books, m.wood, inset(WALLS.east), ...low, 8, [[fireAt - DEEP - 1.15, fireAt - DEEP + 1.15]]);
  shelving(pile, books, m.wood, inset(WALLS.west), ...low, 8, [[doorAt - DEEP - ENTRY.half - 0.16, doorAt - DEEP + ENTRY.half + 0.16], [CABINET[0] - DEEP, CABINET[1] - DEEP]]);
  // The upper storey, on the gallery, all the way round.
  const high = [DECK, TOP - 0.3];
  shelving(pile, books, m.wood, WALLS.north, ...high, 8, []);
  shelving(pile, books, m.wood, WALLS.south, ...high, 8, []);
  shelving(pile, books, m.wood, inset(WALLS.east), ...high, 8, []);
  shelving(pile, books, m.wood, inset(WALLS.west), ...high, 8, []);
  // A cornice where the walls meet the ceiling.
  for (const run of Object.values(WALLS)) {
    const t = [run.n[1], -run.n[0]];
    pile.put(m.wood, CUBE, [run.at[0] + t[0] * run.length / 2 + run.n[0] * 0.25, TOP - 0.15, run.at[1] + t[1] * run.length / 2 + run.n[1] * 0.25], [0, Math.atan2(run.n[0], run.n[1]), 0], [run.length, 0.3, 0.5]);
  }
  surround(pile, m.wood, WALLS.west, [doorAt, ENTRY.half, ENTRY.spring], DEEP, 0.16);
  surround(pile, m.wood, WALLS.south, [archAt, PASS.half, PASS.spring], DEEP, 0.16);
  // The openings through the depth of the shelves: a face flush with the shelves with the arch
  // cut in it, and the reveal lining the arch from there back to the wall.
  for (const [run, mid, half, spring] of [[WALLS.west, doorAt, ENTRY.half, ENTRY.spring], [WALLS.south, archAt, PASS.half, PASS.spring]]) {
    const t = [run.n[1], -run.n[0]];
    const turn = Math.atan2(run.n[0], run.n[1]);
    const spot = (u, off, y) => [run.at[0] + t[0] * u + run.n[0] * off, y, run.at[1] + t[1] * u + run.n[1] * off];
    const wide = half + 0.16;
    const face = spot(mid - wide, DEEP, 0);
    pile.put(m.wood, arched({ at: [face[0], face[2]], n: run.n, length: wide * 2 }, DECK - 0.16 - LEVEL, [[wide, half, spring]]), [0, 0, 0]);
    for (const side of [-1, 1]) pile.put(m.reveal, CUBE, spot(mid + side * (half + 0.005), DEEP / 2, LEVEL + spring / 2), [0, turn, 0], [0.01, spring, DEEP]);
    pile.put(m.reveal, new THREE.CylinderGeometry(half, half, DEEP, 16, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), spot(mid, DEEP / 2, LEVEL + spring), [0, turn, 0]);
  }
}

// The gallery round the walls at the height of the upper storey: its floor, the brackets under
// it, a brass balustrade along its edge with a wooden rail, open where the stair comes up onto the
// west gallery, and the rail the ladder hangs from.
const LANDING = SHELFSTAIR.half[1] * 2 + 0.06;      // the gap in the west balustrade, from the south gallery's edge
function gallery(pile, m) {
  const inner = { x0: X0 + LEDGE, x1: X1 - LEDGE, z0: Z0 + LEDGE, z1: Z1 - LEDGE };
  const thick = 0.16;
  const y = DECK - thick / 2;
  pile.put(m.wood, CUBE, [CX, y, Z1 - LEDGE / 2], [0, 0, 0], [X1 - X0, thick, LEDGE]);
  pile.put(m.wood, CUBE, [CX, y, Z0 + LEDGE / 2], [0, 0, 0], [X1 - X0, thick, LEDGE]);
  pile.put(m.wood, CUBE, [X1 - LEDGE / 2, y, CZ], [0, 0, 0], [LEDGE, thick, inner.z1 - inner.z0]);
  pile.put(m.wood, CUBE, [X0 + LEDGE / 2, y, CZ], [0, 0, 0], [LEDGE, thick, inner.z1 - inner.z0]);
  const edges = [
    [[inner.x0, inner.z1], [inner.x1, inner.z1]],
    [[inner.x1, inner.z1], [inner.x1, inner.z0]],
    [[inner.x1, inner.z0], [inner.x0, inner.z0]],
    [[inner.x0, inner.z0], [inner.x0, inner.z1]],
  ];
  const rail = DECK + 0.95;
  edges.forEach(([a, b], side) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const turn = [0, Math.atan2(dir[0], dir[1]) + Math.PI / 2, 0];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const skip = side === 3 ? LANDING : 0;
    const railed = [a[0] + dir[0] * (long + skip) / 2, a[1] + dir[1] * (long + skip) / 2];
    pile.put(m.wood, CUBE, [mid[0], DECK - thick - 0.02, mid[1]], turn, [long + 0.2, 0.22, 0.12]);
    pile.put(m.trim, CUBE, [mid[0], DECK - thick + 0.06, mid[1]], turn, [long + 0.22, 0.05, 0.16]);
    pile.put(m.wood, CUBE, [railed[0], rail, railed[1]], turn, [long - skip + 0.1, 0.07, 0.12]);
    pile.put(m.brass, CUBE, [railed[0], DECK + 0.1, railed[1]], turn, [long - skip, 0.04, 0.05]);
    const count = Math.round(long / 0.22);
    for (let k = 0; k <= count; k += 1) {
      if ((long * k) / count < skip) continue;
      const at = [a[0] + dir[0] * (long * k) / count, a[1] + dir[1] * (long * k) / count];
      if (k % 9 === 0) pile.put(m.wood, CUBE, [at[0], DECK + 0.5, at[1]], [0, 0, 0], [0.09, 1.0, 0.09]);
      else pile.put(m.brass, POST, [at[0], DECK + 0.52, at[1]], [0, 0, 0], [0.014, 0.82, 0.014]);
    }
    // Brackets under the gallery, from the shelves to its edge, but where an arch is cut in the
    // shelves under it.
    const brackets = Math.round(long / 1.9);
    const out = [-dir[1], dir[0]];                  // from the edge toward the wall
    for (let k = 0; k <= brackets; k += 1) {
      const at = [a[0] + dir[0] * (long * k) / brackets, a[1] + dir[1] * (long * k) / brackets];
      if (side === 3 && Math.abs(at[1] - DOOR[2]) < ENTRY.half + 0.25) continue;
      if (side === 2 && Math.abs(at[0] - ARCH[0]) < PASS.half + 0.25) continue;
      const reach = LEDGE - DEEP;
      strut(pile, m.wood, [at[0] + out[0] * reach, DECK - 0.75, at[1] + out[1] * reach], [at[0] + out[0] * 0.04, DECK - thick, at[1] + out[1] * 0.04], 0.07, 0.07);
    }
  });
  // The rail the ladder runs on, along the gallery's north edge.
  pile.put(m.brass, POST.clone().rotateZ(Math.PI / 2), [CX, DECK - 0.1, inner.z1 - 0.1], [0, 0, 0], [inner.x1 - inner.x0, 0.025, 0.025]);
}

// A library ladder that hangs from the brass rail on the gallery's edge and rolls along it.
const LADDER = SHELFLADDER;
function ladder(room, m) {
  const group = new THREE.Group();
  group.name = 'tardis-library-ladder';
  group.position.set(LADDER.x[0], DECK - 0.1, LADDER.z);
  room.add(group);
  const pile = heap(group);
  const tall = DECK - 0.1 - LEVEL;
  const foot = (side) => [side * 0.26, -tall, -LADDER.run];
  const head = (side) => [side * 0.22, 0.05, 0];
  for (const side of [-1, 1]) {
    strut(pile, m.wood, foot(side), head(side), 0.055, 0.035);
    pile.put(m.brass, CUBE, [side * 0.22, 0.04, 0.03], [0, 0, 0], [0.03, 0.1, 0.08]);
    pile.put(m.iron, POST.clone().rotateZ(Math.PI / 2), [side * 0.27, -tall + 0.05, -LADDER.run], [0, 0, 0], [0.03, 0.05, 0.05]);
  }
  for (let k = 1; k < 12; k += 1) {
    const s = k / 12;
    const y = -tall * (1 - s) + 0.05 * s;
    const z = -LADDER.run * (1 - s);
    const half = 0.26 - 0.04 * s;
    pile.put(m.wood, CUBE, [0, y, z], [0, 0, 0], [half * 2, 0.025, 0.07]);
  }
  pile.done();
  return group;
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
function readingTable(room, pile, m) {
  const [tx, tz] = TABLE.at;
  const [hx, hz] = TABLE.half;
  pile.put(m.oak, CUBE, [tx, BOARD - 0.03, tz], [0, 0, 0], [hx * 2, 0.06, hz * 2]);
  pile.put(m.leather, CUBE, [tx, BOARD + 0.002, tz], [0, 0, 0], [hx * 2 - 0.3, 0.004, hz * 2 - 0.3]);
  pile.put(m.oak, CUBE, [tx, BOARD - 0.12, tz], [0, 0, 0], [hx * 2 - 0.2, 0.12, hz * 2 - 0.2]);
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 1]) {
      const at = [tx + sx * (hx - 0.16), tz + sz * (hz - 0.16)];
      pile.put(m.oak, POST, [at[0], LEVEL + 0.36, at[1]], [0, 0, 0], [0.06, 0.72, 0.06]);
      pile.put(m.oak, POST, [at[0], LEVEL + 0.5, at[1]], [0, 0, 0], [0.085, 0.14, 0.085]);
      pile.put(m.oak, POST, [at[0], LEVEL + 0.2, at[1]], [0, 0, 0], [0.08, 0.1, 0.08]);
    }
  }
  pile.put(m.oak, CUBE, [tx, LEVEL + 0.12, tz], [0, 0, 0], [hx * 2 - 0.3, 0.05, 0.08]);
  // Chairs, a little pushed back, two each side.
  for (const [cx, side, back] of [[tx - 1.05, 1, 0.22], [tx + 1.15, 1, 0.08], [tx - 0.95, -1, 0.1], [tx + 1.05, -1, 0.3]]) chair(pile, m, [cx, tz + side * (hz + back)], side > 0 ? Math.PI : 0);
  // Piles of books, and one open.
  const rand = dice(17);
  let top = BOARD;
  for (const [bx, bz, count] of [[tx - 1.8, tz - 0.4, 4], [tx + 0.6, tz + 0.45, 2], [tx - 0.5, tz - 0.48, 3]]) {
    let y = BOARD;
    for (let k = 0; k < count; k += 1) {
      const thick = 0.04 + rand() * 0.04;
      const color = [m.redBook, m.greenBook, m.blueBook][k % 3];
      const last = k === count - 1;
      pile.put(color, CUBE, [bx + (last ? 0 : (rand() - 0.5) * 0.04), y + thick / 2, bz + (last ? 0 : (rand() - 0.5) * 0.04)], [0, last ? 0 : (rand() - 0.5) * 0.5, 0], [0.26 + (last ? 0 : rand() * 0.06), thick, 0.34 + (last ? 0 : rand() * 0.06)]);
      pile.put(m.paper, CUBE, [bx, y + thick / 2, bz], [0, 0, 0], [0.2, thick * 0.8, 0.28]);
      y += thick;
    }
    if (top === BOARD) top = y;
  }
  sign(room, 0.22, 0.3, drawCover, { x: tx - 1.8, y: top + 0.002, z: tz - 0.4, rx: -Math.PI / 2, ppm: 900 });
  const pages = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex(448, 304, drawPages), roughness: 0.9 }));
  pages.position.set(tx - 1.6, BOARD + 0.03, tz + 0.28);
  pages.rotation.y = 0.25;
  room.add(pages);
  pile.put(m.redBook, CUBE, [tx - 1.6, BOARD + 0.012, tz + 0.28], [0, 0.25, 0], [0.6, 0.024, 0.4]);
  // An inkwell and a pen.
  pile.put(m.glass, POST, [tx + 0.55, BOARD + 0.04, tz - 0.45], [0, 0, 0], [0.04, 0.08, 0.04]);
  pile.put(m.brass, POST, [tx + 0.55, BOARD + 0.085, tz - 0.45], [0, 0, 0], [0.025, 0.012, 0.025]);
  strut(pile, m.paper, [tx + 0.62, BOARD + 0.004, tz - 0.3], [tx + 0.9, BOARD + 0.006, tz - 0.38], 0.008, 0.008);
}

// A library chair: four legs, a seat, a back of three slats, facing `turn`.
function chair(pile, m, [x, z], turn) {
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  const at = (u, y, v) => [x + u * c + v * s, LEVEL + y, z - u * s + v * c];
  for (const u of [-0.2, 0.2]) {
    for (const v of [-0.2, 0.2]) pile.put(m.oak, CUBE, at(u, 0.22, v), [0, turn, 0], [0.045, 0.44, 0.045]);
    strut(pile, m.oak, at(u, 0.44, -0.2), at(u * 1.05, 0.98, -0.27), 0.05, 0.04);
  }
  pile.put(m.leather, CUBE, at(0, 0.47, 0), [0, turn, 0], [0.48, 0.06, 0.46]);
  pile.put(m.oak, CUBE, at(0, 0.95, -0.265), [-0.12, turn, 0], [0.48, 0.09, 0.035]);
  for (const u of [-0.1, 0, 0.1]) strut(pile, m.oak, at(u, 0.5, -0.21), at(u, 0.9, -0.26), 0.035, 0.015);
}

// A banker's lamp: a brass foot and stem, a green glass shade glowing underneath.
function bankersLamp(parent, m, at) {
  const group = new THREE.Group();
  group.position.set(...at);
  parent.add(group);
  const pile = heap(group);
  pile.put(m.brass, new THREE.CylinderGeometry(0.08, 0.1, 0.03, 12), [0, 0.015, 0]);
  pile.put(m.brass, POST, [0, 0.18, -0.03], [0, 0, 0], [0.012, 0.32, 0.012]);
  pile.put(m.brass, CUBE, [0, 0.33, 0], [0, 0, 0], [0.012, 0.012, 0.08]);
  pile.put(m.shade, new THREE.CylinderGeometry(0.1, 0.1, 0.36, 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), [0, 0.35, 0.02], [0.3, 0, 0], [1, 1, 0.7]);
  pile.done();
  const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.08).rotateX(Math.PI / 2), m.reader);
  bulb.position.set(0, 0.33, 0.03);
  group.add(bulb);
  const halo = glow(group, '#FFD890', 0.7, 0, 0.26, 0.05, 0.55);
  return { group, bulb, halo, shade: m.shade };
}

// The globe of Gallifrey on its stand, at the table's east end. It spins when clicked.
function globe(room, m) {
  const group = new THREE.Group();
  group.name = 'tardis-library-globe';
  group.position.set(TABLE.at[0] + TABLE.half[0] - 0.42, BOARD, TABLE.at[1]);
  room.add(group);
  const pile = heap(group);
  pile.put(m.oak, new THREE.CylinderGeometry(0.12, 0.15, 0.05, 16), [0, 0.025, 0]);
  pile.put(m.brass, POST, [0, 0.1, 0], [0, 0, 0], [0.02, 0.12, 0.02]);
  pile.put(m.brass, new THREE.TorusGeometry(0.255, 0.012, 4, 24, Math.PI * 1.2), [0, 0.42, 0], [0, 0, -Math.PI * 0.1 + 0.41]);
  pile.done();
  const tilt = new THREE.Group();
  tilt.position.set(0, 0.42, 0);
  tilt.rotation.z = 0.41;
  group.add(tilt);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 18), new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, drawGlobe), roughness: 0.45, metalness: 0.1 }));
  tilt.add(ball);
  return ball;
}

// The fire in the east wall: a marble surround and mantel, a hearth, the grate and its logs, a
// fire that flickers, and the painting of Gallifrey above it.
function fireplace(room, pile, m) {
  const [fx, fz] = FIRE;
  const face = fx - DEEP;                           // the chimney breast, flush with the shelves
  const mouth = [0.55, 0.95];                       // half the opening's width, and its height
  const breast = DECK - 0.16 - LEVEL;
  pile.put(m.wood, CUBE, [(face + fx) / 2, LEVEL + (mouth[1] + breast) / 2, fz], [0, 0, 0], [DEEP, breast - mouth[1], 2.3]);
  for (const side of [-1, 1]) pile.put(m.wood, CUBE, [(face + fx) / 2, LEVEL + mouth[1] / 2, fz + side * (mouth[0] + 1.15) / 2], [0, 0, 0], [DEEP, mouth[1], 1.15 - mouth[0]]);
  pile.put(m.soot, CUBE, [fx - 0.06, LEVEL + mouth[1] / 2, fz], [0, 0, 0], [0.12, mouth[1], mouth[0] * 2]);
  pile.put(m.soot, CUBE, [(face + fx) / 2, LEVEL + 0.01, fz], [0, 0, 0], [DEEP, 0.02, mouth[0] * 2]);
  // The marble surround: pilasters, a frieze, the mantel shelf, and the hearth before it.
  for (const side of [-1, 1]) pile.put(m.marble, CUBE, [face - 0.1, LEVEL + 0.6, fz + side * (mouth[0] + 0.13)], [0, 0, 0], [0.2, 1.2, 0.26]);
  pile.put(m.marble, CUBE, [face - 0.1, LEVEL + 1.08, fz], [0, 0, 0], [0.2, 0.26, mouth[0] * 2 + 0.52]);
  pile.put(m.marble, CUBE, [face - 0.16, LEVEL + 1.245, fz], [0, 0, 0], [0.34, 0.07, mouth[0] * 2 + 0.8]);
  pile.put(m.marble, CUBE, [face - 0.3, LEVEL + 0.025, fz], [0, 0, 0], [0.7, 0.05, mouth[0] * 2 + 0.9]);
  pile.put(m.iron, CUBE, [face + 0.18, LEVEL + 0.1, fz], [0, 0, 0], [0.3, 0.03, 0.8]);
  for (const side of [-1, 1]) pile.put(m.iron, CUBE, [face + 0.05, LEVEL + 0.18, fz + side * 0.38], [0, 0, 0], [0.04, 0.36, 0.04]);
  for (const [dz, turn, lift] of [[-0.12, 0.25, 0], [0.14, -0.2, 0], [0, 0, 0.08]]) pile.put(m.log, POST.clone().rotateX(Math.PI / 2), [face + 0.2, LEVEL + 0.17 + lift, fz + dz], [0, turn + Math.PI / 2, 0], [0.065, 0.065, 0.62]);
  // On the mantel: two brass candlesticks and a carriage clock.
  for (const side of [-1, 1]) {
    pile.put(m.brass, POST, [face - 0.15, LEVEL + 1.38, fz + side * 0.85], [0, 0, 0], [0.025, 0.2, 0.025]);
    pile.put(m.paper, POST, [face - 0.15, LEVEL + 1.55, fz + side * 0.85], [0, 0, 0], [0.016, 0.14, 0.016]);
  }
  pile.put(m.brass, CUBE, [face - 0.15, LEVEL + 1.37, fz + 0.3], [0, 0, 0], [0.1, 0.18, 0.14]);
  const flames = new THREE.Group();
  flames.position.set(face + 0.2, LEVEL + 0.17, fz);
  room.add(flames);
  const flame = new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, drawFlame), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const tongues = [];
  for (const [dz, turn, size] of [[-0.18, 0.4, 0.8], [0.05, -0.3, 1], [0.22, 0.2, 0.75], [0, 1.2, 0.9]]) {
    const tongue = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.5).translate(0, 0.25, 0), flame);
    tongue.position.set(0, 0, dz);
    tongue.rotation.y = turn + Math.PI / 2;
    tongue.scale.setScalar(size);
    flames.add(tongue);
    tongues.push({ tongue, size, phase: dz * 9 + turn });
  }
  const embers = glow(room, '#FF7A30', 1.6, face + 0.15, LEVEL + 0.3, fz, 0.8);
  // The painting, in a gilt frame.
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshStandardMaterial({ map: canvasTex(600, 400, drawGallifrey), roughness: 0.85, emissive: '#FFFFFF', emissiveIntensity: 0.18 }));
  art.material.emissiveMap = art.material.map;
  art.position.set(face - 0.02, LEVEL + 2.2, fz);
  art.rotation.y = -Math.PI / 2;
  room.add(art);
  for (const [dy, dz, h, w] of [[0.55, 0, 0.1, 1.7], [-0.55, 0, 0.1, 1.7], [0, 0.8, 1.2, 0.1], [0, -0.8, 1.2, 0.1]]) pile.put(m.gilt, CUBE, [face - 0.04, LEVEL + 2.2 + dy, fz + dz], [0, 0, 0], [0.06, h, w]);
  return { tongues, embers };
}

// Two wing armchairs in red leather turned to the fire, a rug, and a small table with a teacup.
function fireside(room, pile, m) {
  const [fx, fz] = FIRE;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex(480, 680, drawRug), roughness: 0.95 }));
  rug.position.set(fx - 2.0, LEVEL + 0.01, fz);
  room.add(rug);
  for (const side of [-1, 1]) {
    const at = [fx - 1.95, fz + side * 1.15];
    armchair(pile, m, at, Math.atan2(fx - 0.4 - at[0], fz - at[1]));
  }
  const stand = [fx - 2.6, fz];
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
function stacks(room, pile, books, m) {
  const names = ['EARTH', 'GALLIFREY', 'EVERYWHERE ELSE'];
  STACKS.forEach((block, i) => {
    const [sx, sz] = block.at;
    const [hx, hz] = block.half;
    const tall = 2.7;
    const top = LEVEL + tall;
    for (const side of [-1, 1]) {
      shelving(pile, books, m.wood, { at: [sx + side * (hx - DEEP), sz + side * hz], n: [side, 0], length: hz * 2 }, LEVEL, top, 7, []);
    }
    pile.put(m.wood, CUBE, [sx, LEVEL + tall / 2, sz], [0, 0, 0], [0.04, tall, hz * 2]);
    for (const end of [-1, 1]) pile.put(m.wood, CUBE, [sx, LEVEL + tall / 2, sz + end * (hz + 0.02)], [0, 0, 0], [hx * 2 + 0.06, tall, 0.06]);
    pile.put(m.wood, CUBE, [sx, top + 0.05, sz], [0, 0, 0], [hx * 2 + 0.12, 0.1, hz * 2 + 0.16]);
    sign(room, 0.62, 0.12, plate(names[i], 0.5), { x: sx, y: LEVEL + 1.7, z: sz + hz + 0.06, ppm: 400 });
    pile.put(m.brass, CUBE, [sx, LEVEL + 1.7, sz + hz + 0.055], [0, 0, 0], [0.68, 0.16, 0.01]);
    pile.put(m.brass, CUBE, [sx, LEVEL + 2.08, sz + hz + 0.1], [0, 0, 0], [0.03, 0.03, 0.16]);
    pile.put(m.brass, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), [sx, LEVEL + 2.05, sz + hz + 0.18], [0.5, 0, 0]);
    pile.put(m.bulb, CUBE, [sx, LEVEL + 2.03, sz + hz + 0.18], [0, 0, 0], [0.34, 0.01, 0.03]);
    glow(room, '#FFD38A', 0.6, sx, LEVEL + 1.95, sz + hz + 0.16, 0.45);
  });
}

// A brass chandelier: a ring of lamps hung on chains from the ceiling.
function chandelier(room, pile, m, at) {
  const [x, z] = at;
  const y = TOP - 1.7;
  pile.put(m.brass, new THREE.TorusGeometry(0.55, 0.025, 4, 24).rotateX(Math.PI / 2), [x, y, z]);
  pile.put(m.brass, new THREE.TorusGeometry(0.25, 0.02, 4, 16).rotateX(Math.PI / 2), [x, y - 0.2, z]);
  pile.put(m.brass, POST, [x, (y + TOP) / 2, z], [0, 0, 0], [0.02, TOP - y, 0.02]);
  pile.put(m.brass, new THREE.SphereGeometry(0.08, 8, 6), [x, y - 0.26, z]);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    const px = x + Math.sin(a) * 0.55;
    const pz = z + Math.cos(a) * 0.55;
    strut(pile, m.brass, [x + Math.sin(a) * 0.25, y - 0.2, z + Math.cos(a) * 0.25], [px, y, pz], 0.015, 0.015);
    pile.put(m.brass, new THREE.CylinderGeometry(0.035, 0.025, 0.06, 8), [px, y + 0.03, pz]);
    pile.put(m.bulb, new THREE.SphereGeometry(0.04, 8, 6).scale(1, 1.5, 1), [px, y + 0.11, pz]);
    glow(room, '#FFD38A', 0.45, px, y + 0.12, pz, 0.7);
  }
}

// A sign hung from the gallery's edge over the aisle, pointing the way to the pool.
function pointer(room, pile, m) {
  const y = DECK - 0.48;
  const z = Z0 + LEDGE + 0.04;
  sign(room, 1.5, 0.3, plate('SWIMMING POOL', 0.46), { x: ARCH[0], y, z, ppm: 300 });
  pile.put(m.wood, CUBE, [ARCH[0], y, z - 0.02], [0, 0, 0], [1.58, 0.38, 0.03]);
  for (const side of [-1, 1]) pile.put(m.brass, POST, [ARCH[0] + side * 0.6, (y + 0.19 + DECK - 0.27) / 2, z - 0.02], [0, 0, 0], [0.008, DECK - 0.27 - y - 0.19, 0.008]);
}

// The roundel set in the middle of the ceiling: the console room's honeycomb of lights, glowing.
function lantern(room, pile, m) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40).rotateX(Math.PI / 2), basic('#FFFFFF'));
  disc.material.map = canvasTex(512, 512, drawRoundels(6));
  disc.position.set(CX, TOP - 0.02, CZ);
  room.add(disc);
  pile.put(m.brass, new THREE.TorusGeometry(1.52, 0.06, 4, 40).rotateX(Math.PI / 2), [CX, TOP - 0.05, CZ]);
  pile.put(m.wood, new THREE.TorusGeometry(1.75, 0.14, 4, 40).rotateX(Math.PI / 2), [CX, TOP - 0.1, CZ]);
}

///////////////
// Building it
///////////////

export function build({ zones, mats }) {
  const room = zones.library;
  const m = {
    ...mats,
    wood: std('#3E2414', { rough: 0.7 }),
    trim: std('#7A4A22', { rough: 0.5, metal: 0.1 }),
    panel: std('#2E1A0E', { rough: 0.8, side: THREE.DoubleSide }),
    ceiling: std('#4A2C16', { rough: 0.9 }),
    oak: std('#7A4A26', { rough: 0.55 }),
    leather: std('#1E4A2C', { rough: 0.6 }),
    chair: std('#6A1C14', { rough: 0.45, flat: false }),
    marble: std('#D6CCB8', { rough: 0.35 }),
    soot: std('#140C08', { rough: 1 }),
    log: std('#3A2414', { rough: 1, emissive: '#FF5A10', ei: 0.25 }),
    gilt: std('#B8913E', { rough: 0.35, metal: 0.5 }),
    redBook: std('#6A1A14', { rough: 0.7 }),
    greenBook: std('#1E3A2A', { rough: 0.7 }),
    blueBook: std('#1A2A44', { rough: 0.7 }),
    paper: std('#E8DCC0', { rough: 0.9 }),
    china: std('#F4F0E8', { rough: 0.3 }),
    tea: std('#5A2A10', { rough: 0.2 }),
    glass: std('#BFE0E8', { rough: 0.1, opacity: 0.25 }),
    shade: std('#1E7A44', { rough: 0.25, emissive: '#2A9A50', ei: 0.5, side: THREE.DoubleSide }),
    bulb: basic('#FFE6B0'),
    reader: basic('#FFE6B0'),
    reveal: std('#3E2414', { rough: 0.7, side: THREE.DoubleSide }),
    vial: basic('#1A2A3A'),
    liquidGold: basic('#FFC24A'),
    liquidBlue: basic('#5ADCFF'),
    liquidRose: basic('#FF8A9A'),
    books: new THREE.MeshStandardMaterial({ map: canvasTex(2048, 2048, drawBooks), roughness: 0.8 }),
    floor: new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, drawBoards), roughness: 0.72 }),
  };
  m.floor.map.wrapS = THREE.RepeatWrapping;
  m.floor.map.wrapT = THREE.RepeatWrapping;
  m.floor.map.repeat.set((X1 - X0) / 1.6, (Z1 - Z0) / 1.6);
  const pile = heap(room);
  const books = spines();
  shell(room, pile, books, m);
  gallery(pile, m);
  shelfStair(pile, m);
  readingStand(pile, m);
  stacks(room, pile, books, m);
  readingTable(room, pile, m);
  const fire = fireplace(room, pile, m);
  fireside(room, pile, m);
  encyclopedia(room, pile, m);
  for (const at of [[CX - 4.5, CZ + 1.0], [CX + 4.0, CZ + 1.0]]) chandelier(room, pile, m, at);
  lantern(room, pile, m);
  pointer(room, pile, m);
  pile.done();
  books.done(room, m.books);
  const climb = ladder(room, m);
  const ball = globe(room, m);
  const lamps = [-1, 1].map((side) => bankersLamp(room, m, [TABLE.at[0] + side * 1.0, BOARD, TABLE.at[1]]));
  lamps[0].group.name = 'tardis-library-lamp';

  // Three lamps: the ceiling's, the reading lamps' and the fire's.
  const high = new THREE.PointLight('#FFD9A0', 3.2, 20, 1);
  high.position.set(CX, TOP - 1.2, CZ);
  room.add(high);
  const reading = new THREE.PointLight('#FFE0A0', 1.8, 7, 1);
  reading.position.set(TABLE.at[0], BOARD + 0.9, TABLE.at[1]);
  room.add(reading);
  const hearth = new THREE.PointLight('#FF8A3A', 2.4, 9, 1);
  hearth.position.set(FIRE[0] - 0.9, LEVEL + 0.7, FIRE[1]);
  room.add(hearth);
  return { ball, climb, lamps, reading, hearth, fire, dark: false, high, base: high.color.clone(), warm: reading.color.clone() };
}

// The fire flickers, and the reading lamps are as the switch left them. The ceiling's lamp and
// the reading lamps' light go red with each stroke of the cloister bell.
const RED = new THREE.Color('#FF2A18');
export function idle(t, parts, drive = {}) {
  if (!parts?.fire) return;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.high.color.copy(parts.base).lerp(RED, bell);
  parts.high.intensity = 3.2 * (1 + 0.8 * bell);
  parts.reading.color.copy(parts.warm).lerp(RED, bell);
  const flicker = 0.82 + 0.1 * Math.sin(t * 11.3) + 0.06 * Math.sin(t * 6.7 + 1.3) + 0.05 * Math.sin(t * 23.1 + 0.4);
  parts.hearth.intensity = 2.4 * flicker;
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
      const [a, b] = state.on ? LADDER.x : [LADDER.x[1], LADDER.x[0]];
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
      parts.reading.intensity = 1.8 * lit;
      for (const lamp of parts.lamps) {
        lamp.halo.material.opacity = 0.55 * lit;
        lamp.bulb.material.color.setScalar(0.25 + 0.75 * lit);
        lamp.shade.emissiveIntensity = 0.08 + 0.42 * lit;
      }
    },
  },
];
