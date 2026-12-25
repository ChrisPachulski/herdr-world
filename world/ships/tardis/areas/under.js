// Under the grating: the stairs down from the pit, and the space beneath the console room. The
// underside of the platform with the rotor's glass column coming down through it into a cage of
// coral roots round the engine's golden heart; the grating overhead on its joists, the console
// room seen up through it and the lamps that light it from below; cables everywhere; the
// Doctor's workbench, his tool chest and shelves of spare parts; a hammock slung between two
// struts; and a mechanic's creeper left by the roots.
import { liveSpares } from './under-spares.js';
import { bulkhead } from './under-wall.js';
import { THREE, std, basic, canvasTex, glow, sign, text, fitFont } from '../../../../storyboard/rig.js';
import { TAU, FACE, disc, ring, gallifreyan, merge, rod, coral } from '../kit.js';
import { stock } from '../books.js';
import { PIT, DECK, WALL, HOLE, STAIR, UNDER, WELL, STRUTS, AREAS, PLAN, CLEAR, DANGLING, HUNG_LAMP, CRATES, CAGE, BUNDLES, toll } from '../plan.js';
import { metal, plain } from '../worn.js';
import { relief } from '../../../../storyboard/shipkit.js';

const CEIL = PIT - 0.05;                            // the underside of the grating
const ROOM = 6.9;                                   // the round wall down here, from the middle
const TALL = CEIL - UNDER;                         // the wall's height
const PANELS = 24;                                  // the wall's panels, a lamp in the middle of each
const BUNDLE = CEIL - 0.42;                         // the height of the cables bundled round the wall
const LAMP = CEIL - 0.54;                           // the height of the wall lamps' middles, half hidden by the bundle
const DISH = 4.3;                                   // the platform's underside reaches this far out
const GAP = 0.32;                                   // half the gap in the wall's pipes, in radians, where the stairs come down
const KEEP = AREAS.find((entry) => entry.id === 'under').anchors;
const HANG = UNDER + PLAN.eye + CLEAR;              // nothing overhead hangs lower: the eye's height and its clearance (plan.js)

const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const jit = (i, k = 0) => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const swing = (p) => 0.5 - 0.5 * Math.cos(p * Math.PI);

// The long light panels overhead, one under each of the strips that shine up through the pit's floor
// (deck.js PIT_STRIPS, whose places these are): bearing, and how far out each runs.
const strips = Array.from({ length: 24 }, (_, i) => ({ a: (i / 24) * TAU + 0.13, r0: DECK + 0.5 + 0.3 * jit(i * 1.9, 1), r1: WALL - 1.0 - 0.3 * jit(i * 4.3, 1) })).filter(({ a, r0, r1 }) => {
  const off = Math.abs(Math.atan2(Math.sin(a - STAIR), Math.cos(a - STAIR)));
  for (let k = 0; k <= 8; k += 1) {
    const [x, , z] = polar(a, r0 + ((r1 - r0) * k) / 8, 0);
    if ((Math.abs(x) < HOLE.x + 0.3 && z > HOLE.z0 - 0.3) || (off < 0.32 && Math.hypot(x, z) < WELL.head + 0.4)) return false;
  }
  return true;
});

///////////////
// Drawing
///////////////

// Soft stains scattered over a tile, carried across its edges so it repeats: `ink(k)` colours each.
function stains(pen, w, h, count, seed, least, most, ink) {
  for (let k = 0; k < count; k += 1) {
    const x = jit(k, seed) * w;
    const y = jit(k, seed + 1) * h;
    const r = least + (most - least) * jit(k, seed + 2);
    for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue;
      const soft = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      soft.addColorStop(0, `rgba(${ink(k)})`);
      soft.addColorStop(1, `rgba(${ink(k).split(',').slice(0, 3).join(',')},0)`);
      pen.fillStyle = soft;
      pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
}

// Runs of rust and damp down a plate, each thinning out as it falls and soft at its sides.
function runs(pen, w, h, count, seed, ink) {
  for (let k = 0; k < count; k += 1) {
    const x = jit(k, seed) * w;
    const y = jit(k, seed + 1) * h * 0.8;
    const long = h * (0.08 + 0.34 * jit(k, seed + 2));
    const wide = 1 + 4 * jit(k, seed + 3);
    const [r, g, b, alpha] = ink(k).split(',');
    for (const [spread, share] of [[3, 0.22], [1.9, 0.3], [0.8, 0.4]]) {
      const fall = pen.createLinearGradient(0, y, 0, y + long);
      fall.addColorStop(0, `rgba(${r},${g},${b},0)`);
      fall.addColorStop(0.12, `rgba(${r},${g},${b},${alpha * share})`);
      fall.addColorStop(1, `rgba(${r},${g},${b},0)`);
      pen.fillStyle = fall;
      pen.fillRect(x - (wide * spread) / 2, y, wide * spread, long);
    }
  }
}

// The ink to draw with for a colour to come out as [r, g, b] on screen from a surface that is its own
// light: three's filmic curve (ACESFilmicToneMapping) at this world's exposure, undone. What is not put through
// that curve (the cells, the plates round the well, the lamplight over the bars) comes out paler than it is named.
const UNGRADE = [[0.64304,0.31119,0.04578], [0.05927,0.93144,0.00929], [0.00596,0.06393,0.93012]];
const UNMIX = [[1.76474,-0.67578,-0.08896], [-0.14703,1.16025,-0.01322], [-0.03634,-0.16244,1.19877]];
function ink(r, g, b, alpha = 1) {
  const light = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const code = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const times = (rows, v) => rows.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
  const bent = times(UNGRADE, [r, g, b].map((v) => light(Math.min(250, v) / 255))).map((o) => {
    const [p, q, s] = [1 - 0.983729 * o, 0.0245786 - 0.432951 * o, -0.000090537 - 0.238081 * o];
    return (-q + Math.sqrt(q * q - 4 * p * s)) / (2 * p);
  });
  const back = times(UNMIX, bent).map((v) => Math.min(255, Math.round(255 * code(Math.max(0, v / 2)))));
  return `rgba(${back.join(',')},${alpha})`;
}

// A bloom of rust: a soft stain, and fine ragged flecks thick in the middle of it and thin at its edge.
function bloom(pen, x, y, r, count, seed, color) {
  const [red, green, blue, alpha] = color.slice(5, -1).split(',');
  const soft = pen.createRadialGradient(x, y, 0, x, y, r * 1.25);
  soft.addColorStop(0, `rgba(${red},${green},${blue},${alpha * 0.75})`);
  soft.addColorStop(0.5, `rgba(${red},${green},${blue},${alpha * 0.4})`);
  soft.addColorStop(1, `rgba(${red},${green},${blue},0)`);
  pen.fillStyle = soft;
  pen.fillRect(x - r * 1.25, y - r * 1.25, r * 2.5, r * 2.5);
  pen.fillStyle = `rgba(${red},${green},${blue},${alpha * 0.6})`;
  pen.beginPath();
  for (let k = 0; k < count * 2; k += 1) {
    const a = jit(k, seed) * TAU;
    const out = r * 1.2 * jit(k, seed + 1);
    const q = Math.max(0.7, (0.02 + 0.1 * jit(k, seed + 2) ** 3) * r);
    const [cx, cy] = [x + Math.cos(a) * out * 1.25, y + Math.sin(a) * out];
    const lean = q * (jit(k, seed + 3) - 0.5);
    pen.moveTo(cx + lean, cy - q * 1.5);
    pen.lineTo(cx + q, cy + lean);
    pen.lineTo(cx - lean, cy + q * 1.3);
    pen.lineTo(cx - q * 0.8, cy - lean);
  }
  pen.fill();
}

// A patch of rust eaten into a plate: hard-edged lobes grown into one another, taller than wide, with
// sound steel left standing in them, flecks cast off round them and a run or two drawn down from their foot.
function blotch(pen, x, y, r, seed, tints, steel, drop) {
  const lobe = (cx, cy, wide, tall, k) => {
    pen.moveTo(cx + wide, cy);
    for (let i = 0; i <= 26; i += 1) {
      const a = (i / 26) * TAU;
      const edge = 0.72 + 0.2 * Math.sin(a * 3 + k * 1.7) + 0.16 * Math.sin(a * 5 + k * 4.1) + 0.34 * (jit((i % 26) + k * 31, seed + 3) - 0.5);
      pen.lineTo(cx + Math.cos(a) * wide * edge, cy + Math.sin(a) * tall * edge);
    }
  };
  const lobes = 3 + Math.floor(5 * jit(seed, 901));
  pen.fillStyle = tints[Math.floor(jit(seed, 902) * tints.length)];
  pen.beginPath();
  for (let k = 0; k < lobes; k += 1) {
    const [cx, cy] = [x + (jit(k, seed) - 0.5) * 2.6 * r, y + (jit(k, seed + 1) - 0.5) * 1.5 * r];
    const size = r * (0.28 + 0.5 * jit(k, seed + 2));
    lobe(cx, cy, size * 0.8, size * 1.15, k);
    if (k % 2) continue;                            // a run from its foot, thin and broken
    const wide = r * (0.05 + 0.08 * jit(k, seed + 4));
    const long = Math.min(drop, r * (0.5 + 1.3 * jit(k, seed + 5)));
    pen.moveTo(cx - wide, cy);
    pen.lineTo(cx - wide * 0.6, cy + long * 0.55);
    pen.lineTo(cx + wide * 0.2, cy + long);
    pen.lineTo(cx + wide * 0.8, cy + long * 0.5);
    pen.lineTo(cx + wide, cy);
  }
  for (let k = 0; k < 10; k += 1) lobe(x + (jit(k, seed + 6) - 0.5) * 4 * r, y + (jit(k, seed + 7) - 0.5) * 2.4 * r, r * (0.03 + 0.08 * jit(k, seed + 8)), r * (0.04 + 0.11 * jit(k, seed + 9)), k + 11);
  pen.fill();
  pen.fillStyle = steel;
  pen.beginPath();
  for (let k = 0; k < 5; k += 1) lobe(x + (jit(k, seed + 10) - 0.5) * 2 * r, y + (jit(k, seed + 11) - 0.5) * 1.3 * r, r * (0.05 + 0.1 * jit(k, seed + 12)), r * (0.06 + 0.16 * jit(k, seed + 13)), k + 23);
  pen.fill();
}

// A rivet's head: a lit dome in the height, a rubbed crown in its ring of grime in the colour.
function rivet(pen, part, x, y, r) {
  if (part === 'rough') return;
  if (part === 'map') {
    pen.fillStyle = 'rgba(10,7,4,0.55)';
    disc(pen, x, y, r * 1.6);
    pen.fillStyle = '#8A7860';
    disc(pen, x, y, r);
    return;
  }
  const dome = pen.createRadialGradient(x, y, 0, x, y, r * 1.2);
  dome.addColorStop(0, '#FFFFFF');
  dome.addColorStop(0.6, '#DADADA');
  dome.addColorStop(1, '#707070');
  pen.fillStyle = dome;
  disc(pen, x, y, r * 1.2);
}

// A drawing made as a surface: its colour, the relief of the same drawing's heights, and how rough
// it is, each drawn by `draw(part)` ('map', 'high' or 'rough') on a tile repeated `across` by `along`;
// the heights at `size` of the rest's fineness, as the relief is the slow part to make.
function sheet(w, h, draw, across, along, strength = 3, size = 1) {
  const out = { map: tiled(w, h, draw('map'), across, along) };
  if (plain) return out;
  const high = canvasTex(w * size, h * size, (pen) => {
    pen.scale(size, size);
    draw('high')(pen, w, h);
  });
  const normal = relief(high.image, { strength: strength * size, wrap: true });
  if (normal) {
    normal.wrapS = THREE.RepeatWrapping;
    normal.wrapT = THREE.RepeatWrapping;
    normal.repeat.set(across, along);
    out.normalMap = normal;
  }
  out.roughnessMap = tiled(w, h, draw('rough'), across, along);
  out.roughnessMap.colorSpace = THREE.NoColorSpace;
  return out;
}

// Deck plates underfoot, four by four to a tile: dark steel cast with raised rings, seams between
// them, bolts at their corners, oil dried in sheens over them, and here and there a grille lit from below.
const GRILLES = [[1, 2], [3, 0]];
function drawPlates(part) {
  return (pen, w, h) => {
    const n = 4;
    const s = w / n;
    const flat = { map: '#14110E', high: '#202020', rough: '#D8D8D8', glow: '#000000' }[part];
    pen.fillStyle = flat;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const [x, y] = [i * s, j * s];
        const grille = GRILLES.some(([p, q]) => p === i && q === j);
        if (grille) {
          const wide = (s - 28) / 7;
          for (let k = 0; k < 7; k += 1) {
            const at = x + 14 + k * wide;
            if (part === 'glow') {
              const hot = pen.createLinearGradient(0, y + 14, 0, y + s - 14);
              hot.addColorStop(0, '#4A1E04');
              hot.addColorStop(0.5, '#F2A048');
              hot.addColorStop(1, '#4A1E04');
              pen.fillStyle = hot;
              pen.fillRect(at + wide * 0.32, y + 14, wide * 0.52, s - 28);
            } else {
              pen.fillStyle = { map: '#6A5C4A', high: '#C0C0C0', rough: '#707070' }[part];
              pen.fillRect(at - wide * 0.16, y + 10, wide * 0.42, s - 20);
            }
          }
          continue;
        }
        if (part === 'glow') continue;
        const tone = Math.round(66 + jit(i, j) * 22);
        pen.fillStyle = part === 'map' ? `rgb(${tone + 6},${tone},${tone - 9})` : part === 'high' ? '#808080' : '#8C8C8C';
        pen.fillRect(x + 4, y + 4, s - 8, s - 8);
        if (part === 'map') {                       // the plate's edges rubbed pale by boots
          pen.strokeStyle = 'rgba(190,168,132,0.34)';
          pen.lineWidth = 2.5;
          pen.strokeRect(x + 6, y + 6, s - 12, s - 12);
        }
        // The rings cast on it: one great ring with smaller ones about it, each plate its own.
        const kind = Math.floor(jit(i * 3 + 1, j + 5) * 4);
        const circles = [
          [[0.5, 0.5, 0.36], [0.5, 0.5, 0.28], [0.36, 0.42, 0.1], [0.62, 0.6, 0.07]],
          [[0.42, 0.56, 0.3], [0.42, 0.56, 0.12], [0.72, 0.26, 0.14]],
          [[0.54, 0.46, 0.34], [0.54, 0.46, 0.2], [0.54, 0.46, 0.06]],
          [[0.32, 0.34, 0.2], [0.66, 0.64, 0.24], [0.66, 0.64, 0.14]],
        ][kind];
        for (const [cx, cy, r] of circles) {
          if (part === 'map') {
            pen.strokeStyle = 'rgba(12,8,5,0.5)';
            pen.lineWidth = 9;
            ring(pen, x + cx * s, y + cy * s, r * s);
            pen.strokeStyle = 'rgba(176,154,118,0.5)';
            pen.lineWidth = 3;
            ring(pen, x + cx * s, y + cy * s, r * s);
          } else {
            pen.strokeStyle = part === 'high' ? '#C8C8C8' : '#5C5C5C';
            pen.lineWidth = 7;
            ring(pen, x + cx * s, y + cy * s, r * s);
          }
        }
        for (const [rx, ry] of [[18, 18], [s - 18, 18], [18, s - 18], [s - 18, s - 18]]) rivet(pen, part, x + rx, y + ry, 5);
      }
    }
    if (part === 'map') {
      stains(pen, w, h, 44, 31, 20, 120, (k) => (k % 3 ? '12,8,5,0.42' : '120,74,34,0.16'));
      pen.strokeStyle = 'rgba(200,184,150,0.09)';
      pen.lineWidth = 1.2;
      for (let k = 0; k < 70; k += 1) {             // scuffs
        const [x, y] = [jit(k, 41) * w, jit(k, 42) * h];
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x + (jit(k, 43) - 0.5) * 120, y + (jit(k, 44) - 0.5) * 120);
        pen.stroke();
      }
    }
    if (part === 'rough') stains(pen, w, h, 26, 51, 30, 130, (k) => (k % 2 ? '30,30,30,0.8' : '220,220,220,0.4'));  // oil's sheen, and dust
  };
}

// The wall: three panels to a tile, each of riveted plates of aged bronze and brown steel, no two
// alike, with seams between them, rust run down from the rivets and edges rubbed pale.
function drawBulkhead(part) {
  return (pen, w, h) => {
    const p = w / 3;
    pen.fillStyle = { map: '#33261B', high: '#6A6A6A', rough: '#C0C0C0' }[part];
    pen.fillRect(0, 0, w, h);
    const plate = (x0, y0, x1, y1, k, up = 0.5) => {
      const [x, y, ww, hh] = [x0 + 1.5, y0 + 1.5, x1 - x0 - 3, y1 - y0 - 3];
      const tone = 0.9 + 0.2 * jit(k, 61);
      const rgb = (jit(k, 62) > 0.55 ? [108, 98, 74] : jit(k, 62) > 0.25 ? [104, 90, 66] : [98, 92, 76]).map((v) => Math.round(v * tone));
      pen.fillStyle = part === 'map' ? `rgb(${rgb.join(',')})` : part === 'high' ? `rgb(${Array(3).fill(Math.round(118 + 34 * up)).join(',')})` : `rgb(${Array(3).fill(Math.round(120 + 50 * jit(k, 63))).join(',')})`;
      pen.fillRect(x, y, ww, hh);
      if (part === 'map') {
        const shade = pen.createLinearGradient(0, y, 0, y + hh);
        shade.addColorStop(0, 'rgba(8,5,3,0.22)');
        shade.addColorStop(0.12, 'rgba(8,5,3,0)');
        shade.addColorStop(0.75, 'rgba(8,5,3,0)');
        shade.addColorStop(1, 'rgba(8,5,3,0.25)');
        pen.fillStyle = shade;
        pen.fillRect(x, y, ww, hh);
        pen.strokeStyle = 'rgba(206,164,104,0.13)';
        pen.lineWidth = 1.6;
        pen.strokeRect(x + 1.5, y + 1.5, ww - 3, hh - 3);
      }
    };
    for (let i = 0; i < 3; i += 1) {
      const x = i * p;
      plate(x, 0, x + p, h * 0.12, i * 11 + 1);
      plate(x, h * 0.12, x + p, h * 0.4, i * 11 + 2);
      const cut = [[0, 0.3, 0.62, 1], [0, 0.46, 1], [0, 0.22, 0.78, 1]][i];
      for (let k = 0; k + 1 < cut.length; k += 1) plate(x + cut[k] * p, h * 0.45, x + cut[k + 1] * p, h * (i === 1 && k === 0 ? 0.7 : 0.96), i * 11 + 3 + k, 0.35 + 0.35 * (k % 2));
      if (i === 1) plate(x, h * 0.7, x + 0.46 * p, h * 0.96, i * 11 + 8, 0.6);
      plate(x, h * 0.4, x + p, h * 0.45, i * 11 + 9, 1);
      plate(x, h * 0.96, x + p, h, i * 11 + 10, 1);
      pen.globalAlpha = 0.34;                       // the rivets, sunk in years of grime
      for (let k = 0; k < 8; k += 1) rivet(pen, part, x + ((k + 0.5) * p) / 8, h * 0.425, 2.4);
      for (const u of cut) for (let k = 0; k < 6; k += 1) if (u > 0 && u < 1) rivet(pen, part, x + u * p + 8, h * (0.49 + k * 0.085), 2);
      pen.globalAlpha = 1;
    }
    if (part === 'map') {
      stains(pen, w, h, 70, 71, 14, 90, (k) => ['10,6,3,0.4', '138,84,38,0.26', '190,160,108,0.18', '46,60,48,0.24'][k % 4]);
      runs(pen, w, h, 90, 81, (k) => ['16,9,4,0.5', '150,104,56,0.3', '196,156,96,0.16'][k % 3]);
      for (let k = 0; k < 70; k += 1) bloom(pen, jit(k, 94) * w, h * (0.1 + 0.88 * jit(k, 95)), 16 + 52 * jit(k, 96), 60, k + 300, ['rgba(132,76,34,0.11)', 'rgba(24,14,8,0.09)', 'rgba(156,100,50,0.08)'][k % 3]);
      pen.fillStyle = 'rgba(220,180,120,0.1)';
      for (let k = 0; k < 160; k += 1) pen.fillRect(jit(k, 91) * w, jit(k, 92) * h, 1 + 5 * jit(k, 93), 1);
    }
    if (part === 'high') stains(pen, w, h, 90, 75, 4, 26, (k) => (k % 2 ? '96,96,96,0.3' : '160,160,160,0.22'));
    if (part === 'rough') stains(pen, w, h, 60, 77, 14, 80, (k) => (k % 2 ? '60,60,60,0.5' : '235,235,235,0.4'));
  };
}

// The wall lamps' light round the whole wall, a panel to each lamp: amber close about the lamp, falling
// away below it, cut off by the bundle of cables over it, dark behind the pipes and at the floor; and
// lower behind the stair, whose own cells are the light there.
function drawWallLight(pen, w, h) {
  pen.fillStyle = '#1C1008';
  pen.fillRect(0, 0, w, h);
  const high = (y) => ((CEIL - y) / TALL) * h;
  const s = w / PANELS;
  for (let k = -1; k <= PANELS; k += 1) {
    const a = ((k + 0.5) / PANELS) * TAU;
    const off = Math.abs(Math.atan2(Math.sin(a - STAIR), Math.cos(a - STAIR)));
    const lit = 0.62 + 0.38 * Math.min(1, Math.max(0, (off - 0.6) / 0.5));
    for (const [wide, tall, stops] of [[1.0, 0.85, [[0, 'rgba(128,72,28,0.7)'], [0.5, 'rgba(92,52,20,0.42)'], [1, 'rgba(60,32,12,0)']]], [0.4, 0.27, [[0, 'rgba(255,196,112,1)'], [0.5, 'rgba(255,170,84,0.75)'], [1, 'rgba(200,110,40,0)']]]]) {
      pen.save();
      pen.globalAlpha = lit;
      pen.translate((k + 0.5) * s, high(LAMP));
      pen.scale(s * wide, h * tall);
      const pool = pen.createRadialGradient(0, 0, 0.1, 0, 0, 1);
      for (const [at, tint] of stops) pool.addColorStop(at, tint);
      pen.fillStyle = pool;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    }
  }
  for (const [y, thick, dark] of [[BUNDLE - 0.05, 0.16, 0.7], [UNDER + 0.42, 0.2, 0.55], [UNDER, 0.3, 0.8]]) {
    const at = high(y);
    const r = (thick / TALL) * h;
    const shade = pen.createLinearGradient(0, at - r, 0, at + r);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(0.5, `rgba(0,0,0,${dark})`);
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = shade;
    pen.fillRect(0, at - r, w, 2 * r);
  }
}

// A wall lamp's glass: hot near its top where the bulb is, amber through, deep orange at its rim.
function drawLamp(pen, w, h) {
  pen.fillStyle = '#A04A10';
  pen.fillRect(0, 0, w, h);
  const glass = pen.createRadialGradient(w * 0.46, h * 0.5, 0, w / 2, h / 2, w / 2);
  glass.addColorStop(0, '#FFF0C0');
  glass.addColorStop(0.16, '#FFD07A');
  glass.addColorStop(0.5, '#F29A38');
  glass.addColorStop(0.85, '#C4661A');
  glass.addColorStop(1, '#7A3608');
  pen.fillStyle = glass;
  pen.fillRect(0, 0, w, h);
}

// The red pipe's paint: glossy, gone brown in patches, flaked off in small ragged chips to dull steel
// and rust, thick in some places and hardly at all in others.
function drawPaint(part) {
  return (pen, w, h) => {
    pen.fillStyle = { map: '#6A3C2C', high: '#A0A0A0', rough: '#4A4A4A' }[part];
    pen.fillRect(0, 0, w, h);
    stains(pen, w, h, 46, 101, 8, 60, (k) => (part === 'map' ? ['40,16,8,0.42', '176,98,66,0.3', '74,34,20,0.4'][k % 3] : k % 2 ? '60,60,60,0.35' : '190,190,190,0.4'));
    for (let k = 0; k < 30; k += 1) {
      const color = part === 'map' ? ['rgba(134,112,88,0.62)', 'rgba(58,24,12,0.7)', 'rgba(120,78,46,0.6)'][k % 3] : part === 'high' ? 'rgba(96,96,96,0.8)' : 'rgba(190,190,190,0.75)';
      bloom(pen, jit(k, 105) * w, jit(k, 106) * h, 8 + 30 * jit(k, 107) ** 2, 26, k + 400, color);
    }
  };
}

// Bone: ochre and tan, finely ridged along the limb, with small dark pits in it all over, longer than
// they are wide the way the limb runs, thick in some drifts and thin in others.
function drawBone(part) {
  return (pen, w, h) => {
    const map = part === 'map';
    pen.fillStyle = { map: '#B69A6E', high: '#B0B0B0', rough: '#A8A8A8' }[part];
    pen.fillRect(0, 0, w, h);
    if (part === 'rough') {
      stains(pen, w, h, 24, 111, 30, 100, () => '120,120,120,0.5');
      return;
    }
    stains(pen, w, h, 60, 113, 20, 130, (k) => (map ? ['116,80,42,0.34', '206,168,112,0.3', '92,62,32,0.26'][k % 3] : k % 2 ? '130,130,130,0.4' : '196,196,196,0.4'));
    pen.lineCap = 'round';
    for (let k = 0; k < 1500; k += 1) {              // the ridges
      const [x, y] = [jit(k, 121) * w, jit(k, 122) * h];
      const long = 40 + 90 * jit(k, 123);
      const lean = Math.sin(y * 0.0123 + x * 0.0061) * 0.35 + (jit(k, 124) - 0.5) * 0.3;
      const lift = k % 2;
      pen.strokeStyle = map ? (lift ? 'rgba(214,174,116,0.09)' : 'rgba(76,46,20,0.1)') : (lift ? 'rgba(206,206,206,0.13)' : 'rgba(126,126,126,0.15)');
      pen.lineWidth = 1.5 + 4 * jit(k, 125);
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        if (x + dx < -60 || x + dx > w + 60 || y + dy < -140 || y + dy > h + 10) continue;
        pen.beginPath();
        pen.moveTo(x + dx, y + dy);
        pen.quadraticCurveTo(x + dx + lean * long * 0.2, y + dy + long / 2, x + dx + lean * long, y + dy + long);
        pen.stroke();
      }
    }
    for (let k = 0; k < 1500; k += 1) {              // the pits
      const [x, y] = [jit(k, 131) * w, jit(k, 132) * h];
      const drift = 0.5 + 0.5 * Math.sin((x / w) * TAU + 1.3) * Math.cos((y / h) * TAU * 2 + 0.6);
      if (jit(k, 136) > 0.35 + 0.65 * drift) continue;
      const r = 1.2 + 2.1 * jit(k, 133) ** 1.7 + (k % 23 ? 0 : 1.4);
      const lean = Math.sin(y * 0.0123 + x * 0.0061) * -0.35 + (jit(k, 134) - 0.5) * 0.5;
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        if (x + dx < -24 || x + dx > w + 24 || y + dy < -24 || y + dy > h + 24) continue;
        pen.save();
        pen.translate(x + dx, y + dy);
        pen.rotate(lean);
        pen.scale(1, 1.5 + 1.5 * jit(k, 135));
        const pit = pen.createRadialGradient(0, 0, 0, 0, 0, r * 1.35);
        for (const [at, tint] of map
          ? [[0, 'rgba(30,14,6,0.95)'], [0.55, 'rgba(44,22,9,0.86)'], [0.8, 'rgba(84,50,22,0.4)'], [1, 'rgba(110,72,36,0)']]
          : [[0, 'rgba(8,8,8,1)'], [0.55, 'rgba(40,40,40,0.9)'], [1, 'rgba(150,150,150,0)']]) pit.addColorStop(at, tint);
        pen.fillStyle = pit;
        disc(pen, 0, 0, r * 1.35);
        pen.restore();
      }
    }
  };
}

// The light the room's lamps throw on its floor ('floor') or its ceiling ('ceiling'), the whole
// round of it seen from above, x to the right and z down: the long panels overhead, the heart in
// the middle of the floor, and the wall lamps round its rim.
function drawPlan(part) {
  return (pen, w, h) => {
    const px = w / (2 * ROOM);
    const at = (a, r) => [w / 2 + r * Math.sin(a) * px, h / 2 + r * Math.cos(a) * px];
    pen.fillStyle = part === 'floor' ? '#1C1008' : '#1A0F07';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'lighter';
    const spot = ([x, y], r, ink) => {
      const pool = pen.createRadialGradient(x, y, 0, x, y, r * px);
      pool.addColorStop(0, `rgba(${ink},1)`);
      pool.addColorStop(0.45, `rgba(${ink},0.35)`);
      pool.addColorStop(1, `rgba(${ink},0)`);
      pen.fillStyle = pool;
      pen.fillRect(x - r * px, y - r * px, 2 * r * px, 2 * r * px);
    };
    if (part === 'floor') spot([w / 2, h / 2], 3.6, '255,176,84');
    for (let k = 0; k < PANELS; k += 1) spot(at(((k + 0.5) / PANELS) * TAU, ROOM - 0.2), part === 'floor' ? 1.1 : 0.8, part === 'floor' ? '78,42,15' : '120,66,24');
    for (const { a, r0, r1 } of strips) for (const u of [0.1, 0.3, 0.5, 0.7, 0.9]) spot(at(a, r0 + (r1 - r0) * u), part === 'floor' ? 1.0 : 0.42, part === 'floor' ? '40,25,12' : '150,102,50');
    pen.globalCompositeOperation = 'source-over';
  };
}

// The middle of the platform's underside round the rotor's collar: plates in a ring, seamed, bolted
// and stamped with the ship's writing.
function drawHub(part) {
  return (pen, w, h) => {
    const m = w / 2;
    pen.fillStyle = { map: '#6E644E', high: '#909090', rough: '#8A8A8A' }[part];
    pen.fillRect(0, 0, w, h);
    if (part !== 'rough') {
      for (const [r0, r1, n, k0] of [[0.44, 0.66, 9, 3], [0.66, 1.02, 14, 17]]) {
        for (let k = 0; k < n; k += 1) {
          const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
          if (part === 'map') {
            pen.fillStyle = jit(k, k0) > 0.5 ? `rgba(24,16,9,${0.35 * jit(k, k0 + 1)})` : `rgba(196,172,124,${0.22 * jit(k, k0 + 1)})`;
            pen.beginPath();
            pen.arc(m, m, r1 * m, a, b);
            pen.arc(m, m, r0 * m, b, a, true);
            pen.fill();
          }
          pen.strokeStyle = part === 'map' ? '#140D07' : '#202020';
          pen.lineWidth = 4;
          pen.beginPath();
          pen.moveTo(m + Math.cos(a) * r0 * m, m + Math.sin(a) * r0 * m);
          pen.lineTo(m + Math.cos(a) * r1 * m, m + Math.sin(a) * r1 * m);
          pen.stroke();
          for (let j = 1; j < 6; j += 1) for (const r of [r0 + 0.02, r1 - 0.02]) rivet(pen, part, m + Math.cos(a + ((b - a) * j) / 6) * r * m, m + Math.sin(a + ((b - a) * j) / 6) * r * m, 2.8);
          if (n === 14 && k % 3 === 1) gallifreyan(pen, m + Math.cos((a + b) / 2) * 0.82 * m, m + Math.sin((a + b) / 2) * 0.82 * m, 0.1 * m, part === 'map' ? '#9A8258' : '#D0D0D0', k);
        }
        pen.strokeStyle = part === 'map' ? '#140D07' : '#202020';
        pen.lineWidth = 5;
        ring(pen, m, m, r0 * m);
      }
    }
    stains(pen, w, h, 50, 221, 10, 80, (k) => (part === 'map' ? ['18,11,6,0.5', '146,96,48,0.24', '196,170,124,0.2'][k % 3] : k % 2 ? '90,90,90,0.25' : '180,180,180,0.25'));
  };
}

// A light panel's diffuser: two long tubes behind milky glass, brightest in the middle of its
// length, falling to amber at its ends and its edges.
function drawDiffuser(pen, w, h) {
  const along = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, ink] of [[0, '#C0701E'], [0.05, '#F4B45E'], [0.16, '#FFE6B4'], [0.5, '#FFF8E8'], [0.84, '#FFE6B4'], [0.95, '#F4B45E'], [1, '#C0701E']]) along.addColorStop(at, ink);
  pen.fillStyle = along;
  pen.fillRect(0, 0, w, h);
  const over = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, ink] of [[0, 'rgba(196,112,34,0.75)'], [0.12, 'rgba(250,196,120,0.4)'], [0.3, 'rgba(255,252,240,0.6)'], [0.5, 'rgba(250,214,156,0.35)'], [0.7, 'rgba(255,252,240,0.6)'], [0.88, 'rgba(250,196,120,0.4)'], [1, 'rgba(196,112,34,0.75)']]) over.addColorStop(at, ink);
  pen.fillStyle = over;
  pen.fillRect(0, 0, w, h);
}

// Plain brown steel for beams and coamings: streaked, spotted with rust, its edges rubbed.
function drawSteel(part, rusty = false) {
  return (pen, w, h) => {
    pen.fillStyle = { map: '#7E7460', high: '#909090', rough: '#989898' }[part];
    pen.fillRect(0, 0, w, h);
    stains(pen, w, h, 46, 141, 12, 90, (k) => (part === 'map' ? ['26,18,11,0.42', '148,96,50,0.3', '190,166,124,0.26', '44,38,30,0.4'][k % 4] : k % 2 ? '80,80,80,0.4' : '190,190,190,0.3'));
    if (part === 'map') runs(pen, w, h, 60, 145, (k) => (k % 2 ? '24,13,6,0.42' : '146,84,36,0.24'));
    if (rusty && part === 'map') {                  // the risers': rust bloomed through and run
      stains(pen, w, h, 90, 211, 4, 34, (k) => ['14,9,5,0.6', '156,100,50,0.42', '20,13,8,0.55'][k % 3]);
      stains(pen, w, h, 260, 219, 1.5, 9, (k) => ['16,10,6,0.6', '170,112,58,0.45', '142,84,38,0.5'][k % 3]);
      runs(pen, w, h, 60, 215, (k) => ['158,112,64,0.25', '14,8,4,0.4'][k % 2]);
    }
    for (let k = 0; k < 340; k += 1) {
      pen.fillStyle = part === 'map' ? (k % 2 ? 'rgba(28,16,8,0.5)' : 'rgba(206,166,112,0.3)') : (k % 2 ? 'rgba(100,100,100,0.4)' : 'rgba(190,190,190,0.3)');
      pen.fillRect(jit(k, 151) * w, jit(k, 152) * h, 1 + 3 * jit(k, 153), 1 + 3 * jit(k, 154));
    }
  };
}

// Sawn boards: fine grain along the canvas's width, a few knots, and dirt worked into them.
function drawWood(part) {
  return (pen, w, h) => {
    pen.fillStyle = { map: '#8C7252', high: '#909090', rough: '#B0B0B0' }[part];
    pen.fillRect(0, 0, w, h);
    const knots = Array.from({ length: 5 }, (_, k) => [jit(k, 167) * w, jit(k, 168) * h, 5 + 8 * jit(k, 169)]);
    for (let k = 0; k < 330; k += 1) {
      const y = jit(k, 161) * h;
      const bend = (jit(Math.floor(y / 40), 162) - 0.5) * 8;
      const dark = jit(k, 163) > 0.42;
      pen.strokeStyle = part === 'map' ? (dark ? `rgba(52,34,18,${0.08 + 0.2 * jit(k, 164)})` : 'rgba(192,160,114,0.17)') : (dark ? 'rgba(84,84,84,0.3)' : 'rgba(180,180,180,0.2)');
      pen.lineWidth = 0.6 + 1.3 * jit(k, 165) ** 2;
      pen.beginPath();
      for (let i = 0; i <= 24; i += 1) {
        const x = (i * w) / 24;
        let off = bend * Math.sin((i / 24) * TAU);
        for (const [kx, ky, r] of knots) off += Math.sign(y - ky || 1) * r * 1.3 * Math.exp(-(((x - kx) / (r * 2.6)) ** 2) - (((y - ky) / (r * 1.5)) ** 2));
        pen.lineTo(x, y + off);
      }
      pen.stroke();
    }
    if (part !== 'rough') for (const [x, y, r] of knots) {
      const eye = pen.createRadialGradient(x, y, 0, x, y, r);
      eye.addColorStop(0, part === 'map' ? 'rgba(30,17,8,0.85)' : 'rgba(60,60,60,0.8)');
      eye.addColorStop(1, part === 'map' ? 'rgba(66,42,22,0)' : 'rgba(120,120,120,0)');
      pen.fillStyle = eye;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    if (part === 'map') stains(pen, w, h, 30, 171, 8, 60, (k) => (k % 3 ? '26,15,7,0.3' : '204,172,122,0.18'));
  };
}

// The pegboard over the bench, each tool's outline painted on it. One outline is empty.
function drawPegboard(pen, w, h) {
  pen.fillStyle = '#6E4C2C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A2614';
  for (let x = 10; x < w; x += 18) for (let y = 10; y < h; y += 18) disc(pen, x, y, 2.2);
  pen.strokeStyle = '#E8D8B0';
  pen.lineWidth = 3;
  const outline = (x, y, ww, hh) => pen.strokeRect(x, y, ww, hh);
  outline(w * 0.06, h * 0.12, w * 0.05, h * 0.55);
  outline(w * 0.13, h * 0.12, w * 0.04, h * 0.5);
  outline(w * 0.2, h * 0.1, w * 0.12, h * 0.16);
  outline(w * 0.62, h * 0.1, w * 0.035, h * 0.6);
  outline(w * 0.68, h * 0.1, w * 0.035, h * 0.52);
  outline(w * 0.74, h * 0.1, w * 0.035, h * 0.44);
  outline(w * 0.8, h * 0.1, w * 0.035, h * 0.36);
  // The empty one: a slim body, a ring at its tip.
  pen.strokeStyle = '#F4E6C0';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.45, h * 0.2, w * 0.03, h * 0.52);
  ring(pen, w * 0.465, h * 0.16, w * 0.022);
  pen.setLineDash([6, 6]);
  pen.strokeRect(w * 0.44, h * 0.12, w * 0.05, h * 0.64);
  pen.setLineDash([]);
  // A page pinned up, in circular Gallifreyan.
  pen.fillStyle = '#E8DEC4';
  pen.fillRect(w * 0.87, h * 0.08, w * 0.11, h * 0.4);
  gallifreyan(pen, w * 0.925, h * 0.22, w * 0.04, '#2A3A5A', 3);
  gallifreyan(pen, w * 0.925, h * 0.38, w * 0.028, '#2A3A5A', 7);
  pen.fillStyle = '#B03020';
  disc(pen, w * 0.925, h * 0.1, 4);
}

// A blueprint of the console, in white on blue, annotated in Gallifreyan.
function drawBlueprint(pen, w, h) {
  pen.fillStyle = '#1E3C70';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(200,220,255,0.18)';
  pen.lineWidth = 1;
  for (let x = 0; x < w; x += 16) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y < h; y += 16) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  pen.strokeStyle = '#E8F0FF';
  pen.lineWidth = 2;
  const cx = w * 0.36;
  const cy = h * 0.5;
  for (const r of [h * 0.38, h * 0.14]) {
    pen.beginPath();
    for (let k = 0; k <= 6; k += 1) {
      const a = (k * Math.PI) / 3;
      if (k) pen.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else pen.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    pen.stroke();
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k * Math.PI) / 3;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * h * 0.14, cy + Math.sin(a) * h * 0.14);
    pen.lineTo(cx + Math.cos(a) * h * 0.38, cy + Math.sin(a) * h * 0.38);
    pen.stroke();
  }
  ring(pen, cx, cy, h * 0.06);
  gallifreyan(pen, w * 0.78, h * 0.3, h * 0.17, '#E8F0FF', 5);
  gallifreyan(pen, w * 0.8, h * 0.74, h * 0.11, '#E8F0FF', 2);
}

// One face of the platform's underside, its wide edge (the top of the canvas) against the
// platform: riveted bronze plates, two vents glowing with the lamps inside the platform, a
// stamped roundel, and the rotor's green light along its narrow edge round the collar.
function drawDish(part) {
  return (pen, w, h) => {
    const lit = part === 'glow';
    pen.fillStyle = { glow: '#000000', map: '#6E583C', high: '#909090', rough: '#8A8A8A' }[part];
    pen.fillRect(0, 0, w, h);
    if (!lit) {
      stains(pen, w, h, 50, 191, 10, 70, (k) => (part === 'map' ? ['20,12,6,0.45', '150,98,50,0.25', '186,150,100,0.2'][k % 3] : k % 2 ? '70,70,70,0.3' : '180,180,180,0.25'));
      if (part === 'map') runs(pen, w, h, 40, 195, (k) => (k % 2 ? '18,10,5,0.4' : '140,80,34,0.22'));
      pen.fillStyle = part === 'map' ? '#1A110A' : '#202020';
      for (const x of [0.33, 0.66]) pen.fillRect(w * x - 2, 0, 4, h);
      pen.fillRect(0, h * 0.5 - 2, w, 4);
      for (let i = 0; i < 16; i += 1) for (const y of [0.05, 0.45, 0.55, 0.9]) rivet(pen, part, w * (0.03 + i * 0.0625), h * y, 2.6);
      pen.strokeStyle = part === 'map' ? 'rgba(190,150,96,0.6)' : '#D0D0D0';
      pen.lineWidth = 4;
      ring(pen, w * 0.5, h * 0.26, h * 0.15);
      gallifreyan(pen, w * 0.5, h * 0.26, h * 0.13, part === 'map' ? '#A88452' : '#D8D8D8', 6);
      gallifreyan(pen, w * 0.5, h * 0.72, h * 0.1, part === 'map' ? '#8A6A42' : '#C8C8C8', 3);
    }
    for (const x of [0.1, 0.72]) {
      pen.fillStyle = lit ? '#000000' : part === 'map' ? '#120B06' : '#282828';
      pen.fillRect(w * x, h * 0.14, w * 0.18, h * 0.24);
      for (let k = 0; k < 5; k += 1) {
        const y = h * 0.16 + k * h * 0.045;
        const slot = pen.createLinearGradient(w * x, 0, w * (x + 0.18), 0);
        for (const [at, ink] of lit ? [[0, '#6A2E08'], [0.5, '#FFB860'], [1, '#6A2E08']] : [[0, '#3A2A1A'], [1, '#3A2A1A']]) slot.addColorStop(at, ink);
        pen.fillStyle = slot;
        pen.fillRect(w * x + 6, y, w * 0.18 - 12, h * 0.02);
      }
    }
    if (part === 'high' || part === 'rough') return;
    const line = pen.createLinearGradient(0, h * 0.9, 0, h);
    line.addColorStop(0, lit ? 'rgba(40,200,150,0)' : 'rgba(60,90,70,0)');
    line.addColorStop(1, lit ? 'rgba(40,200,150,0.25)' : 'rgba(60,90,70,0.4)');
    pen.fillStyle = line;
    pen.fillRect(0, h * 0.9, w, h * 0.1);
  };
}

// Hammock canvas: faded stripes along its length, its weave, the pulls and stains of long use.
function drawStripes(pen, w, h) {
  const colors = ['#B8AA88', '#7A4636', '#B8AA88', '#40506A'];
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = colors[i % 4];
    pen.fillRect(0, (i * h) / 8, w, h / 8);
    pen.fillStyle = 'rgba(40,30,20,0.35)';
    pen.fillRect(0, (i * h) / 8, w, 1.5);
  }
  for (let x = 0; x < w; x += 3) {
    pen.fillStyle = `rgba(40,30,20,${0.05 + 0.13 * jit(x, 241)})`;
    pen.fillRect(x, 0, 1.4, h);
  }
  for (let y = 0; y < h; y += 3) {
    pen.fillStyle = `rgba(255,246,220,${0.02 + 0.07 * jit(y, 242)})`;
    pen.fillRect(0, y, w, 1);
  }
  stains(pen, w, h, 26, 243, 14, 90, (k) => (k % 2 ? '60,40,22,0.2' : '230,214,176,0.14'));
}

// The stencil on a packing crate: its letters clear in black paint, a little worn off.
function drawStencil(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  text(pen, 'TYPE 40', w / 2, h * 0.42, { font: `700 ${Math.round(h * 0.26)}px ${FACE}`, color: '#FFFFFF', align: 'center', track: '3px' });
  text(pen, 'SPARES', w / 2, h * 0.78, { font: `700 ${Math.round(h * 0.3)}px ${FACE}`, color: '#FFFFFF', align: 'center', track: '4px' });
  for (let k = 0; k < 420; k += 1) {
    pen.fillStyle = `rgba(0,0,0,${0.25 + 0.5 * jit(k, 231)})`;
    pen.fillRect(jit(k, 232) * w, jit(k, 233) * h, 1 + 7 * jit(k, 234), 1 + 2 * jit(k, 235));
  }
}

// The fuse board: dials, a row of fuses and lettering in two scripts.
function drawBoard(pen, w, h) {
  pen.fillStyle = '#3A3A34';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1A1A16';
  pen.lineWidth = 4;
  pen.strokeRect(4, 4, w - 8, h - 8);
  for (let i = 0; i < 3; i += 1) {
    const x = w * (0.2 + i * 0.3);
    pen.fillStyle = '#A89A7C';
    disc(pen, x, h * 0.22, w * 0.1);
    pen.strokeStyle = '#2A2420';
    pen.lineWidth = 2;
    ring(pen, x, h * 0.22, w * 0.1);
    pen.beginPath();
    pen.moveTo(x, h * 0.22);
    pen.lineTo(x + Math.cos(-0.6 - i) * w * 0.08, h * 0.22 + Math.sin(-0.6 - i) * w * 0.08);
    pen.strokeStyle = '#B02818';
    pen.stroke();
  }
  gallifreyan(pen, w * 0.25, h * 0.8, w * 0.1, '#C8B890', 4);
  text(pen, 'ZERO POINT', w * 0.68, h * 0.78, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#C8B890', align: 'center' });
  text(pen, 'FIELD', w * 0.68, h * 0.86, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#C8B890', align: 'center' });
}

// Woven wool: a check of two greens and an ochre line, its threads crossed.
function drawWool(part) {
  return (pen, w, h) => {
    pen.fillStyle = part === 'map' ? '#5E6A48' : '#808080';
    pen.fillRect(0, 0, w, h);
    if (part === 'map') {
      pen.fillStyle = 'rgba(40,46,28,0.55)';
      for (const [x, y, ww, hh] of [[0, 0, w * 0.4, h], [0, 0, w, h * 0.4]]) pen.fillRect(x, y, ww, hh);
      pen.fillStyle = 'rgba(196,150,74,0.75)';
      for (const at of [0.68, 0.74]) {
        pen.fillRect(w * at, 0, w * 0.018, h);
        pen.fillRect(0, h * at, w, h * 0.018);
      }
    }
    for (let i = 0; i < w; i += 4) for (let j = 0; j < h; j += 4) {
      const up = (i / 4 + j / 4) % 2;
      const v = part === 'map' ? (up ? 'rgba(255,250,220,0.09)' : 'rgba(0,0,0,0.16)') : (up ? '#B0B0B0' : '#606060');
      pen.fillStyle = v;
      pen.fillRect(i, j, 4, 4);
    }
  };
}

// A soft round halo, brightest in the middle.
function drawHalo(pen, w, h) {
  const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  light.addColorStop(0, 'rgba(255,255,255,1)');
  light.addColorStop(0.3, 'rgba(255,255,255,0.4)');
  light.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
}

// A shaft of light falling through the grating: bright at the top, fading toward the floor.
function drawShaft(pen, w, h) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, 'rgba(255,255,255,0.9)');
  fall.addColorStop(0.5, 'rgba(255,255,255,0.3)');
  fall.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  const side = pen.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.3, 'rgba(0,0,0,0)');
  side.addColorStop(0.7, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = side;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

///////////////
// Shapes
///////////////

const local = new THREE.Matrix4();
const whole = new THREE.Matrix4();
const turnQ = new THREE.Quaternion();
const turnE = new THREE.Euler();
const atV = new THREE.Vector3();
const sizeV = new THREE.Vector3();

// A place by the wall, `a` round from the doors and `r` out, on the floor down here: its own +z
// faces the roots, so what stands there faces whoever comes to it from the middle.
function spot(a, r, y = UNDER) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...polar(a, r, y)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a + Math.PI, 0)), new THREE.Vector3(1, 1, 1));
}

// Texture coordinates by the metre for a part whose surface is drawn at a real size: `tile` metres of
// it to one picture, along the part's longest side, each part starting somewhere of its own.
function measured(piece, tile, size, seed) {
  const p = piece.attributes.position;
  const n = piece.attributes.normal;
  piece.computeBoundingBox();
  const box = piece.boundingBox;
  const spans = [0, 1, 2].map((k) => (box.max.getComponent(k) - box.min.getComponent(k)) * size[k]);
  const long = spans.indexOf(Math.max(...spans));
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const flat = [0, 1, 2].map((k) => Math.abs(n.getComponent(i, k) + n.getComponent(i + 1, k) + n.getComponent(i + 2, k)));
    const out = flat.indexOf(Math.max(...flat));
    const u = out === long ? (long + 1) % 3 : long;
    const v = 3 - out - u;
    for (let j = i; j < i + 3; j += 1) {
      uv[j * 2] = (p.getComponent(j, u) * size[u]) / tile + jit(seed, 201);
      uv[j * 2 + 1] = (p.getComponent(j, v) * size[v]) / tile + jit(seed, 202) + out * 0.37;
    }
  }
  piece.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// A box with its edges cut off at 45 degrees by `b`, so they catch the light.
function bevelled(w, h, d, b = 0.012) {
  const half = [w / 2, h / 2, d / 2];
  const corner = (signs, out) => signs.map((sign, k) => sign * (half[k] - (k === out ? 0 : b)));
  const position = [];
  const normal = [];
  const face = (points, way) => {
    const n = new THREE.Vector3(...way).normalize();
    const e = new THREE.Vector3(...points[1]).sub(new THREE.Vector3(...points[0])).cross(new THREE.Vector3(...points[2]).sub(new THREE.Vector3(...points[0])));
    const order = e.dot(n) < 0 ? [...points].reverse() : points;
    for (let k = 1; k + 1 < order.length; k += 1) for (const q of [order[0], order[k], order[k + 1]]) {
      position.push(...q);
      normal.push(n.x, n.y, n.z);
    }
  };
  for (let k = 0; k < 3; k += 1) {
    const [u, v] = [(k + 1) % 3, (k + 2) % 3];
    for (const sk of [-1, 1]) {
      const way = [0, 0, 0];
      way[k] = sk;
      face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const signs = []; signs[k] = sk; signs[u] = a; signs[v] = c; return corner(signs, k); }), way);
      for (const su of [-1, 1]) {
        const lean = [0, 0, 0];
        lean[k] = sk;
        lean[u] = su;
        const edge = (sv, out) => { const signs = []; signs[k] = sk; signs[u] = su; signs[v] = sv; return corner(signs, out); };
        face([edge(-1, k), edge(1, k), edge(1, u), edge(-1, u)], lean);
      }
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) face([0, 1, 2].map((k) => corner([sx, sy, sz], k)), [sx, sy, sz]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  return geometry;
}

// A shape's picture fitted into a window of one, [from, to] across it and [from, to] up it.
function windowed(geometry, [u0, u1, v0, v1]) {
  const uv = geometry.attributes.uv;
  for (let k = 0; k < uv.count; k += 1) uv.setXY(k, u0 + (u1 - u0) * uv.getX(k), v0 + (v1 - v0) * uv.getY(k));
  return geometry;
}

// Only some of a box's six faces (right, left, top, foot, front, back), for the many small boxes seen from one side.
function faces(box, kept) {
  box.setIndex(kept.flatMap((k) => Array.from(box.index.array.slice(k * 6, k * 6 + 6))));
  return box;
}

// A shape turned on a lathe from `profile`, [out, up] points from its foot to its head.
const turned = (profile, sides = 28) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);

// A limb of coral along `points`: broad, smooth and round, thinning from r0 to r1, swelling and
// wandering a little as bone does, closed over round at its end, and spread by `flare` at its start and `spread` at its end;
// with `lead` it grows out of nothing over that much of its length.
// One picture of its skin covers BONE metres.
const BONE = 0.95;
// It is fluted down its length, and eaten here and there by holes a thumb would go in, each with a lip to it.
function limb(points, r0, r1, segs, sides, seed, flare = 0, spread = 0, lead = 0) {
  if (!plain) [segs, sides] = [Math.round(segs * 1.5), Math.round(sides * 1.5)];
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const long = curve.getLength();
  const round = Math.max(1, Math.round((Math.PI * (r0 + r1)) / BONE));
  const position = [];
  const uv = [];
  const index = [];
  const c = new THREE.Vector3();
  const cap = 5;                                    // the last rings, drawn in to the round tip
  const holes = plain ? [] : Array.from({ length: Math.round(long * (r0 + r1) * 62) }, (_, k) => [jit(k, seed + 601), jit(k, seed + 602) * TAU, 0.022 + 0.045 * jit(k, seed + 603) ** 2, 0.5 + 0.5 * jit(k, seed + 604)]);
  const eaten = (u, a, r) => {
    let deep = 0;
    for (const [hu, ha, size, much] of holes) {
      const along = (u - hu) * long;
      if (Math.abs(along) > size * 1.7) continue;
      const turn = a - ha, d = Math.hypot(along * 0.75, Math.atan2(Math.sin(turn), Math.cos(turn)) * r) / size;
      if (d < 1) deep -= much * size * 0.75 * (1 - d * d) ** 1.5;
      else if (d < 1.7) deep += much * size * 0.13 * Math.sin(((d - 1) / 0.7) * Math.PI);
    }
    return Math.max(-0.45 * r, deep);
  };
  const neck = 1 - r1 / long;
  for (let i = 0; i <= segs; i += 1) {
    const last = i > segs - cap ? ((i - (segs - cap)) / cap) * (Math.PI / 2) : 0;
    const u = Math.min(1, last ? neck + (1 - neck) * Math.sin(last) : (i / (segs - cap)) * neck);
    curve.getPointAt(u, c);
    const near = Math.round(u * segs);
    const [n, b] = [frames.normals[near], frames.binormals[near]];
    const tip = Math.max(0.02, Math.cos(last));
    const r = (r0 + (r1 - r0) * u) * (1 + flare * (1 - u) ** 5 + spread * u ** 7) * (1 + 0.05 * Math.sin(u * 9 + seed) + 0.03 * Math.sin(u * 21 + seed * 2)) * tip * (lead && u < lead ? Math.max(0.05, Math.sin((u / lead) * (Math.PI / 2))) : 1);
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const twist = a + 0.9 * u * Math.sin(seed * 1.7) + 0.25 * Math.sin(u * 6 + seed);
      const flute = plain ? 0 : 0.075 * (Math.abs(Math.sin(twist * 2.5 + seed)) ** 0.7 - 0.65) + 0.035 * Math.sin(twist * 9 + u * 11 * long) * Math.sin(u * 15 * long + seed);
      const k = r * (1 + 0.09 * Math.sin(a * 2 + u * 3 + seed) + 0.045 * Math.sin(a * 3 - u * 7 + seed * 2) + 0.02 * Math.sin(a * 5 + u * 17) + flute) + (last ? 0 : eaten(u, a, r));
      const [cos, sin] = [Math.cos(a) * k, Math.sin(a) * k];
      position.push(c.x + cos * n.x + sin * b.x, c.y + cos * n.y + sin * b.y, c.z + cos * n.z + sin * b.z);
      uv.push((j / sides) * round, (u * long) / BONE + seed);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  for (let i = 0; i <= segs; i += 1) {              // the seam down it shaded as one skin
    const [p, q] = [i * (sides + 1), i * (sides + 1) + sides];
    const both = new THREE.Vector3().fromBufferAttribute(normal, p).add(new THREE.Vector3().fromBufferAttribute(normal, q)).normalize();
    normal.setXYZ(p, both.x, both.y, both.z);
    normal.setXYZ(q, both.x, both.y, both.z);
  }
  return geometry;
}

// Every still part, joined by material when done. `at(frame)` sets the place the next parts are
// measured from; parts put with no frame are in the room's own coordinates.
function stack(parent) {
  const piles = new Map();
  let count = 0;
  let frame = new THREE.Matrix4();
  const keep = (material, piece) => {
    if (!piles.has(material)) piles.set(material, []);
    piles.get(material).push(piece);
  };
  return {
    at(next) {
      frame = next ?? new THREE.Matrix4();
    },
    put(material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      local.compose(atV.set(...at), turnQ.setFromEuler(turnE.set(turn[0], turn[1], turn[2], turn[3] ?? 'XYZ')), sizeV.set(...size));
      whole.multiplyMatrices(frame, local);
      const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      if (material.userData.metre) measured(piece, material.userData.metre, size, (count += 1));
      keep(material, piece.applyMatrix4(whole));
    },
    // A round bar from a to b, in the current frame.
    bar(material, a, b, r, sides = 6) {
      const from = new THREE.Vector3(...a);
      const to = new THREE.Vector3(...b);
      const geometry = new THREE.CylinderGeometry(r, r, from.distanceTo(to), sides, 1, true);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
      geometry.translate(...from.lerp(to, 0.5).toArray());
      keep(material, geometry.toNonIndexed().applyMatrix4(frame));
      geometry.dispose();
    },
    // A cable along a smooth curve through `points`, in the current frame.
    cable(material, points, r, segs = 16, sides = 7) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      const geometry = new THREE.TubeGeometry(curve, segs, r, sides, false);
      keep(material, geometry.toNonIndexed().applyMatrix4(frame));
      geometry.dispose();
    },
    // A limb of coral along `points` (see limb()), in the room's own coordinates.
    grow(material, points, r0, r1, segs, sides, seed, flare = 0, spread = 0, lead = 0) {
      const geometry = limb(points, r0, r1, segs, sides, seed, flare, spread, lead);
      keep(material, geometry.toNonIndexed());
      geometry.dispose();
    },
    done() {
      for (const [material, pieces] of piles) merge(parent, pieces, material);
    },
  };
}

// A place measured from another: `at` and `turn` in the frame given.
const within = (frame, at, turn = [0, 0, 0]) => frame.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));

// A flat outline of [x, y] points cut from plate `thick` deep, its edges rubbed off by `b`.
function plateOf(points, thick, b = 0.0015) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: thick - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -thick / 2 + b);
}

// A spanner hung by its ring: a flattened ring at the top, a waisted shank, an open jaw below.
function spanner(pile, material, at, long, turn = [0, 0, 0]) {
  const r = 0.016 + long * 0.035;
  const [out, half] = [r * 1.35, r * 0.62];
  const from = -Math.PI / 2 + Math.asin(half / out);
  const jaw = Array.from({ length: 15 }, (_, k) => {
    const a = from + (k / 14) * (TAU - 2 * Math.asin(half / out));
    return [Math.cos(a) * out, Math.sin(a) * out];
  });
  jaw.push([-half, 0.15 * r], [0, 0.45 * r], [half, 0.15 * r]);
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
  const put = (geometry, x, y, size) => pile.put(material, geometry.scale(...(size ?? [1, 1, 1])).translate(x, y, 0).applyMatrix4(frame), [0, 0, 0]);
  put(new THREE.TorusGeometry(r, r * 0.34, 7, 18), 0, 0, [1, 1, 0.75]);
  put(plateOf([[-r * 0.42, -r], [-r * 0.3, -long * 0.3], [-r * 0.3, -long * 0.7], [-r * 0.5, -long + r], [r * 0.5, -long + r], [r * 0.3, -long * 0.7], [r * 0.3, -long * 0.3], [r * 0.42, -r]], 0.009), 0, 0);
  put(plateOf(jaw, 0.012), 0, -long - r * 0.3);
}

// A driver hanging handle up: a fluted handle with a round butt, a ferrule and a long blade.
function driver(pile, mats, grip, at, long) {
  const h = long * 0.42;
  const [x, y, z] = at;
  pile.put(grip, turned([[0.006, 0], [0.011, 0.004], [0.013, h * 0.12], [0.02, h * 0.3], [0.021, h * 0.8], [0.017, h * 0.95], [0.001, h]], 10), [x, y - h, z]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.0085, 0.0085, 0.022, 10), [x, y - h - 0.008, z]);
  pile.put(mats.steel, new THREE.CylinderGeometry(0.0052, 0.0052, long - h - 0.03, 8), [x, y - h - (long - h - 0.03) / 2, z]);
  pile.put(mats.steel, bevelled(0.013, 0.03, 0.004, 0.001), [x, y - long + 0.018, z]);
}

// A jar with a neck and a lid, and what is kept in it.
function jar(pile, mats, look, at, h, r, fill) {
  const [x, y, z] = at;
  pile.put(fill, turned([[0, 0], [r * 0.94, 0], [r, 0.008], [r, h * 0.72], [r * 0.9, h * 0.82], [r * 0.72, h * 0.86], [r * 0.72, h * 0.9]], 16), [x, y, z]);
  pile.put(mats.brass, turned([[r * 0.8, 0], [r * 0.82, h * 0.13], [r * 0.7, h * 0.15], [0, h * 0.15]], 16), [x, y + h * 0.87, z]);
  pile.put(look.paper, new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.3, 8, 1, true, -0.8, 1.6), [x, y + h * 0.38, z]);
}

// A packing crate built of boards: battens round its edges, planks between them, its name stencilled
// on two sides. `frame` its place, its foot in the middle.
function crateOf(pile, mats, look, frame, s, seed) {
  pile.at(within(frame, [0, 0, 0]));
  const b = 0.018;
  const rail = s * 0.13;
  pile.put(look.dark, new THREE.BoxGeometry(s - 4 * b, s - 2 * b, s - 4 * b), [0, s / 2, 0]);
  for (let side = 0; side < 4; side += 1) {
    pile.at(within(frame, [0, 0, 0], [0, (side * Math.PI) / 2, 0]));
    const z = s / 2 - b * 1.5;
    for (let k = 0; k < 4; k += 1) {
      const w = (s - 0.02) / 4;
      pile.put(look.board, faces(new THREE.BoxGeometry(s - 0.03, w - 0.008, b), [2, 3, 4]), [0, 0.01 + (k + 0.5) * w, z + (jit(seed + side, k) - 0.5) * 0.006]);
    }
    for (const x of [-1, 1]) pile.put(look.board, faces(new THREE.BoxGeometry(rail, s, b), [0, 1, 2, 4]), [x * (s / 2 - rail / 2 - (side % 2 ? b * 1.02 : 0)), s / 2, s / 2 - b / 2]);
    for (const y of [rail / 2, s - rail / 2]) pile.put(look.board, faces(new THREE.BoxGeometry(s - 2 * rail - 0.004, rail, b), [2, 3, 4]), [0, y, s / 2 - b / 2 - 0.002]);
    for (const x of [-1, 1]) for (const y of [rail / 2, s - rail / 2]) pile.put(mats.iron, new THREE.CircleGeometry(0.0065, 6), [x * (s / 2 - rail / 2), y, s / 2 + 0.0015]);
    if (side % 2 === 0) pile.put(look.stencil, new THREE.PlaneGeometry(s - 2 * rail - 0.03, (s - 2 * rail) * 0.8), [0, s / 2, z + b / 2 + 0.005]);
  }
  pile.at(frame);
  for (let k = 0; k < 4; k += 1) pile.put(look.board, faces(new THREE.BoxGeometry(s / 4 - 0.007, b, s), [0, 1, 2, 4, 5]), [-s / 2 + ((k + 0.5) * s) / 4, s - b / 2 + 0.004 * jit(seed, k + 5), 0]);
  pile.at(null);
}

// A cable hung between two points, sagging `sag` below the line between them.
function sagging(a, b, sag, count = 7) {
  const points = [];
  for (let i = 0; i <= count; i += 1) {
    const u = i / count;
    points.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
  }
  return points;
}

// A sheet hung from both ends and sagging between them: `long` along x, `wide` along z, its
// lowest point `sag` below its ends, its sides curling up. Facing up, with texture coordinates.
// `from` and `to` (-1 to 1 along it) and `cover` (of its width) give a piece of the same sheet,
// `lift` above it: a blanket lying in it.
function slung(long, wide, sag, along = 16, across = 6, from = -1, to = 1, cover = 1, lift = 0) {
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= along; i += 1) {
    const u = i / along;
    const s = from + (to - from) * u;
    for (let j = 0; j <= across; j += 1) {
      const v = j / across;
      const c = (2 * v - 1) * cover;
      const pinch = 0.35 + 0.65 * Math.sqrt(1 - s * s);
      position.push(s * long / 2, -sag * (1 - s * s) + 0.12 * c * c * pinch + lift, c * wide / 2 * pinch);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < along; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A texture made from a drawing, repeating `across` by `along` times.
function tiled(w, h, draw, across, along) {
  const texture = canvasTex(w, h, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(across, along);
  return texture;
}

// A lit surface drawn on a canvas.
function painted(w, h, draw, o = {}) {
  const material = std('#FFFFFF', { rough: o.rough ?? 0.8, metal: o.metal ?? 0, side: o.side, flat: false });
  material.map = canvasTex(w, h, draw);
  return mirrors(material, 0.7);
}

///////////////
// The stairs
///////////////

// The stairs down under the grating: a well in the floor of the pit, back left, with steps falling
// from the wall toward the platform into the lit level below, between handrails of aged copper on
// patinated posts. Each tread is a slab of open grating, its bars standing on edge, behind a worn
// steel nosing set with lit cells, flush between blocks of steel; and behind each a solid riser,
// stained, that catches the glow of the cells over the tread. The parts are laid out in the stair's
// own frame, x across it and z out from the middle of the room (plan.js WELL).
const CELLS = 24;                                   // the lit cells along a nosing, two squares of the grating to each
const NOSE = 0.062;                                 // a nosing's height

// The lit cells of a nosing, four rows of a whole step's, no two cells alike: five bright bars to each
// behind amber glass, hotter toward the middle of the step, and round each its thin recess, warm with its spill.
function drawCells(pen, w, h) {
  const across = 2 * WELL.step;
  const wide = 0.025;
  const pitch = ((across - wide) / CELLS / across) * w;
  const tall = h / 4;
  pen.fillStyle = ink(100, 48, 12);
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 4; row += 1) for (let k = 0; k < CELLS; k += 1) {
    const x = (wide / across) * w + k * pitch + 1.5;
    const s = pitch - (wide / across) * w - 3;
    const y = row * tall + tall * 0.07;
    const t = tall * 0.86;
    const hot = 1 - 0.14 * Math.abs((2 * (k + 0.5)) / CELLS - 1) ** 1.4 - 0.08 * jit(k, row + 851);
    const ground = pen.createLinearGradient(x, 0, x + s, 0);
    for (const [at, rgb] of [[0, [176, 84, 16]], [0.18, [232, 132, 34]], [0.5, [244, 152, 46]], [0.82, [232, 132, 34]], [1, [176, 84, 16]]]) ground.addColorStop(at, ink(...rgb.map((v) => v * hot)));
    pen.fillStyle = ground;
    pen.fillRect(x, y, s, t);
    for (let j = 0; j < 5; j += 1) {
      const at = y + t * (0.1 + j * 0.2);
      const own = hot * (0.94 + 0.06 * jit(k * 5 + j, row + 861));
      const bar = pen.createLinearGradient(x, 0, x + s, 0);
      for (const [u, rgb] of [[0, [232, 138, 40]], [0.18, [255, 194, 88]], [0.5, [255, 222, 140]], [0.82, [255, 194, 88]], [1, [232, 138, 40]]]) bar.addColorStop(u, ink(...rgb.map((v) => v * own)));
      pen.fillStyle = bar;
      pen.fillRect(x, at - t * 0.055, s, t * 0.11);
      pen.fillStyle = ink(140, 64, 12);
      pen.fillRect(x, at + t * 0.075, s, t * 0.05);
    }
  }
}

// The risers, one to a row from the top of the stair down: brown steel, dark under the nosing over it,
// rust bloomed and run on it, more the lower the step; at its foot the curve into the tread, rubbed
// and warm in the light of the cells.
const RISERS = Math.round((PIT - UNDER) / WELL.rise);
function drawRisers(pen, w, h) {
  const s = h / RISERS;
  for (let i = 0; i < RISERS; i += 1) {
    const y = i * s;
    const low = Math.min(1, i / 9);
    const fall = pen.createLinearGradient(0, y, 0, y + s);
    for (const [at, rgb] of [[0, [6, 3, 1]], [0.14, [13, 7, 3]], [0.45, [33, 19, 8]], [0.72, [35 + 3 * low, 20 + low, 8 + low]], [0.765, [18, 8, 2]], [0.785, [80, 40, 12]], [0.86, [64 + 14 * low, 31 + 7 * low, 9 + 2 * low]], [0.93, [82, 41, 12]], [1, [44, 22, 7]]]) fall.addColorStop(at, ink(...rgb));
    pen.fillStyle = fall;
    pen.fillRect(0, y, w, s);
    pen.save();
    pen.beginPath();
    pen.rect(0, y, w, s);
    pen.clip();
    const rusts = [ink(50 + 8 * low, 25 + 5 * low, 10 + 2 * low), ink(44 + 6 * low, 22 + 3 * low, 9), ink(56 + 12 * low, 29 + 6 * low, 11 + 3 * low)];
    const count = Math.round((3 + 10 * low) * (0.6 + 0.8 * jit(i, 591)));   // some steps far worse than others
    for (let k = 0; k < count; k += 1) {
      const deep = 0.26 + 0.36 * jit(k, i + 501);
      blotch(pen, jit(k, i + 521) * w, y + deep * s, s * (0.05 + 0.11 * jit(k, i + 541)), 1000 + i * 40 + k, rusts, ink(35, 20, 8), (0.75 - deep) * s);
    }
    for (let k = 0; k < 5; k += 1) blotch(pen, jit(k, i + 561) * w, y + 0.87 * s, s * (0.03 + 0.04 * jit(k, i + 581)), 2000 + i * 40 + k, [ink(104, 54, 18), ink(48, 25, 9)], ink(74, 38, 12), s * 0.06);
    const foot = pen.createLinearGradient(0, 0, w, 0);   // the gleam along the very foot of the curve, over the brightest cells
    for (const [at, alpha] of [[0, 0], [0.25, 0.15], [0.5, 0.9], [0.75, 0.15], [1, 0]]) foot.addColorStop(at, ink(222, 136, 54, alpha * (0.35 + 0.65 * Math.exp(-(((i - 8) / 4) ** 2)))));
    pen.fillStyle = foot;
    pen.fillRect(0, y + s * 0.95, w, s * 0.04);
    pen.restore();
  }
  const ends = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, dark] of [[0, 0.55], [0.12, 0.28], [0.5, 0], [0.88, 0.28], [1, 0.55]]) ends.addColorStop(at, `rgba(0,0,0,${dark})`);
  pen.fillStyle = ends;
  pen.fillRect(0, 0, w, h);
}

// The metal of the nosings: sixteen blocks of brown steel in the upper half, each worn its own way
// with a paler rim; in the lower, flat brown to the left and the amber the cells throw on a block's cheeks to the right.
const FLAT = [0.05, 0.45, 0.1, 0.4];
const CHEEK = [0.55, 0.95, 0.05, 0.45];
function drawTrim(pen, w, h) {
  const s = w / 16;
  for (let k = 0; k < 16; k += 1) {
    const warm = 0.9 + 0.25 * jit(k, 601);
    const body = pen.createLinearGradient(k * s, 0, (k + 1) * s, 0);
    for (const [at, rgb] of [[0, [152, 82, 25]], [0.1, [114, 58, 17]], [0.28, [86, 42, 13]], [0.5, [75, 36, 11]], [0.72, [86, 42, 13]], [0.9, [114, 58, 17]], [1, [152, 82, 25]]]) body.addColorStop(at, ink(...rgb.map((v) => v * warm)));
    pen.fillStyle = body;
    pen.fillRect(k * s, 0, s, h / 2);
    for (let j = 0; j < 4; j += 1) bloom(pen, (k + 0.15 + 0.7 * jit(j, k + 611)) * s, h * 0.5 * jit(j, k + 621), s * 0.3, 18, k * 7 + j, j % 2 ? 'rgba(20,10,5,0.2)' : 'rgba(150,92,52,0.2)');
  }
  const under = pen.createLinearGradient(0, h * 0.4, 0, h / 2);   // the blocks' feet, in shade
  under.addColorStop(0, 'rgba(0,0,0,0)');
  under.addColorStop(1, 'rgba(0,0,0,0.2)');
  pen.fillStyle = under;
  pen.fillRect(0, h * 0.4, w, h * 0.1);
  pen.fillStyle = ink(58, 29, 10);
  pen.fillRect(0, h / 2, w / 2, h / 2);
  pen.fillStyle = ink(132, 70, 21);
  pen.fillRect(w / 2, h / 2, w / 2, h / 2);
}

// The nosings' lips, one to a row from the top of the stair down: steel worn silver where boots land,
// brightest in the middle of the steps halfway up and brown at the sides, chipped and scratched along its length.
function drawEdges(pen, w, h) {
  const s = h / RISERS;
  for (let i = 0; i < RISERS; i += 1) {
    const mid = Math.exp(-(((i - 6) / 3) ** 2));
    const base = pen.createLinearGradient(0, 0, w, 0);
    for (let k = 0; k <= 24; k += 1) {
      const u = Math.abs(k / 24 - 0.5) * 2;
      const shine = Math.min(1, 0.16 + 0.2 * Math.min(1, i / 4) + 0.62 * mid * Math.exp(-((u / 0.4) ** 2)) + 0.16 * Math.exp(-((u / 0.5) ** 2)) - 0.12 * u + 0.1 * (jit(k, i + 721) - 0.5));
      base.addColorStop(k / 24, ink(...[[66, 254], [31, 232], [6, 200]].map(([least, most]) => least + (most - least) * shine)));
    }
    pen.fillStyle = base;
    pen.fillRect(0, i * s, w, s);
    pen.save();
    pen.beginPath();
    pen.rect(0, i * s, w, s);
    pen.clip();
    for (let k = 0; k < 230; k += 1) {
      const dark = k % 5 < 3;
      pen.fillStyle = dark ? `rgba(58,30,14,${0.25 + 0.5 * jit(k, i + 731)})` : `rgba(255,214,150,${0.15 + 0.3 * jit(k, i + 731)})`;
      const [x, y] = [jit(k, i + 701) * w, (i + (dark ? jit(k, i + 711) ** 0.6 : jit(k, i + 711))) * s];
      pen.beginPath();
      pen.ellipse(x, y, dark ? 2 + 12 * jit(k, i + 741) ** 2 : 4 + 26 * jit(k, i + 741) ** 2, dark ? 1.5 + 5 * jit(k, i + 751) : 1.2, 0, 0, TAU);
      pen.fill();
    }
    pen.restore();
  }
}

// The bars of the grating from above, four rows of a tread each from the upper steps to the lower:
// brown steel, rust gathered where the bars cross, nicked bright, lit most in the middle.
function drawTread(pen, w, h) {
  const s = h / 4;
  for (let row = 0; row < 4; row += 1) {
    const y = row * s;
    const fall = pen.createLinearGradient(0, y, 0, y + s);
    const k0 = [0.95, 1.15, 1.2, 1.3][row];
    for (const [at, rgb] of [[0, [168, 104, 54]], [0.4, [140, 85, 42]], [1, [112, 67, 32]]]) fall.addColorStop(at, ink(...rgb.map((v) => v * k0)));
    pen.fillStyle = fall;
    pen.fillRect(0, y, w, s);
    for (let k = 0; k < 260; k += 1) {
      pen.fillStyle = k % 3 ? 'rgba(112,46,18,0.3)' : 'rgba(40,18,8,0.2)';
      const cell = w / (CELLS * 2);
      disc(pen, Math.round(jit(k, row + 741) * CELLS * 2) * cell, y + s * (0.06 + jit(k, row + 751) * 0.94), 5 + 12 * jit(k, row + 761));
    }
    for (let k = 0; k < 300; k += 1) {
      const x = 0.5 + (jit(k, row + 771) - 0.5) * (0.5 + 0.5 * jit(k, row + 781));
      pen.fillStyle = `rgba(255,${206 + Math.round(30 * jit(k, row + 791))},150,${0.45 + 0.5 * jit(k, row + 801)})`;
      const along = k % 2;
      pen.fillRect(x * w, y + s * jit(k, row + 811), along ? 6 + 20 * jit(k, row + 821) : 5, along ? 5 : 5 + 14 * jit(k, row + 821));
    }
  }
  const sheen = pen.createLinearGradient(0, 0, w, 0);   // the warm light of the steps, lying across their middle
  for (const [at, alpha] of [[0.24, 0], [0.4, 0.3], [0.5, 0.42], [0.6, 0.3], [0.76, 0]]) sheen.addColorStop(at, ink(236, 158, 82, alpha));
  pen.fillStyle = sheen;
  pen.fillRect(0, 0, w, h);
  const ends = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, dark] of [[0, 0.32], [0.3, 0.06], [0.5, 0], [0.7, 0.06], [1, 0.32]]) ends.addColorStop(at, `rgba(0,0,0,${dark})`);
  pen.fillStyle = ends;
  pen.fillRect(0, 0, w, h);
}

// The plates round the well's mouth: old brown steel, rust run faintly down it, lit from below by the
// long panels toward the stair's foot and falling away toward its head.
function drawCoaming(pen, w, h) {
  const along = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, rgb] of [[0, [124, 58, 16]], [0.35, [104, 48, 13]], [0.7, [82, 38, 11]], [1, [52, 24, 8]]]) along.addColorStop(at, ink(...rgb));
  pen.fillStyle = along;
  pen.fillRect(0, 0, w, h);
  stains(pen, w, h, 90, 881, 8, 70, (k) => ['20,10,4,0.3', '168,102,44,0.16', '60,30,12,0.3', '140,96,54,0.14'][k % 4]);
  runs(pen, w, h * 1.2, 120, 884, (k) => ['16,8,3,0.5', '170,104,50,0.24', '34,18,8,0.4'][k % 3]);
  for (let k = 0; k < 40; k += 1) bloom(pen, jit(k, 887) * w, jit(k, 888) * h, 8 + 26 * jit(k, 889), 24, k + 890, k % 2 ? 'rgba(20,10,5,0.26)' : 'rgba(158,92,40,0.24)');
  const shade = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, dark] of [[0, 0.45], [0.2, 0.1], [0.8, 0], [0.97, 0.05], [1, 0.4]]) shade.addColorStop(at, `rgba(0,0,0,${dark})`);
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
}

// A cardboard box's side: ribbed, scuffed and stained, a run of old tape down it and which way up it goes.
function drawCard(pen, w, h) {
  pen.fillStyle = '#8A7250';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) {
    pen.fillStyle = x % 8 ? 'rgba(60,42,22,0.12)' : 'rgba(220,190,140,0.08)';
    pen.fillRect(x, 0, 2, h);
  }
  stains(pen, w, h, 26, 905, 8, 46, (k) => (k % 2 ? '40,24,10,0.3' : '196,160,108,0.18'));
  pen.fillStyle = 'rgba(206,176,112,0.55)';
  pen.fillRect(w * 0.44, 0, w * 0.13, h * 0.42);
  pen.fillStyle = 'rgba(46,28,14,0.75)';
  for (const x of [w * 0.78, w * 0.88]) {
    pen.fillRect(x - 3, h * 0.66, 6, h * 0.22);
    pen.beginPath();
    pen.moveTo(x - 10, h * 0.68);
    pen.lineTo(x, h * 0.54);
    pen.lineTo(x + 10, h * 0.68);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(40,24,12,0.5)';
  pen.lineWidth = 5;
  pen.strokeRect(0, 0, w, h);
}

// What shows through the grating beside the well: the dark of the pit's floor, and on the left half,
// the left side's, lamplight broken through it.
function drawLining(pen, w, h) {
  pen.fillStyle = ink(15, 8, 4);
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k += 1) bloom(pen, jit(k, 831) * w, jit(k, 832) * h, 10 + 16 * jit(k, 833), 12, k + 830, 'rgba(120,64,24,0.16)');
  pen.globalAlpha = 0.6;
  drawGold(pen, 0, h * 0.34, w / 2, h * 0.36);
  pen.globalAlpha = 1;
}

// Lamplight on crumpled brass, seen in pieces: bright gold broken by dark folds.
function drawGold(pen, x, y, w, h) {
  pen.save();
  pen.translate(x, y);
  const body = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, alpha] of [[0, 0], [0.2, 0.75], [0.5, 1], [0.8, 0.75], [1, 0]]) body.addColorStop(at, ink(206, 128, 44, alpha));
  pen.fillStyle = body;
  pen.fillRect(w * 0.12, 0, w * 0.76, h);
  for (let k = 0; k < 54; k += 1) {
    const at = jit(k, 841) * h;
    const dark = k % 3;
    pen.fillStyle = dark ? 'rgba(20,9,3,0.6)' : 'rgba(255,214,130,0.4)';
    pen.beginPath();
    pen.moveTo(w * jit(k, 842), at);
    pen.quadraticCurveTo(w * jit(k, 843), at + h * 0.05, w * jit(k, 844), at + h * (0.03 + 0.1 * jit(k, 845)));
    pen.quadraticCurveTo(w * jit(k, 846), at + h * 0.08, w * jit(k, 842), at);
    pen.fill();
  }
  const rim = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, dark] of [[0, 1], [0.12, 1], [0.34, 0], [0.66, 0], [0.88, 1], [1, 1]]) rim.addColorStop(at, `rgba(0,0,0,${dark})`);
  pen.fillStyle = rim;
  pen.fillRect(0, 0, w, h);
  pen.restore();
}

function stairs(parent, mats, look) {
  const well = new THREE.Group();
  well.name = 'tardis-under-stairs';
  well.rotation.y = STAIR;
  parent.add(well);
  const z0 = WELL.foot;
  const z1 = WELL.head;
  const deep = 0.3;                                 // how far the well's walls reach below the pit floor
  const count = Math.round((PIT - UNDER) / WELL.rise);
  const rise = (PIT - UNDER) / count;
  const run = (z1 - z0) / count;
  const slope = (z) => UNDER + ((z - z0) / (z1 - z0)) * (PIT - UNDER);  // the stair's line, through the middle of every tread
  const pile = stack(well);
  const across = 2 * WELL.step;
  // The head of the well: a plate from the top step out under the grating's lip, which the feet walk on.
  const lid = run * 0.5 + 0.13;
  const lidAt = z1 + 0.065 - run * 0.25;
  pile.put(look.stringer, new THREE.BoxGeometry(across, 0.05, lid), [0, PIT - 0.035, lidAt]);
  pile.put(look.barSide, new THREE.BoxGeometry(across, 0.052, 0.006), [0, PIT - 0.036, lidAt - lid / 2 - 0.002]);
  // The treads.
  const tread = run + 0.03;
  const wide = 0.025;                               // a block's width
  const pitch = (across - wide) / CELLS;
  const thin = [0.0045, 0.022];                     // a bar's thickness, and how tall it stands on edge
  const cove = 0.036;                               // the curve that turns a tread up into its riser
  const tops = [];
  const sides = [];
  const lit = [];
  const risers = [];
  const deepIn = 0.009;                             // how far the cells lie back between the blocks
  const [from, to] = [0.012, run + 0.016];          // the grating, from behind the nosing's lip to the riser, off the nosing's face
  const flat = (w, d, x, y, z, front, i) => {
    const bar = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z).toNonIndexed();
    const [p, uv] = [bar.attributes.position, bar.attributes.uv];
    const row = Math.min(3, Math.floor(i / 3.5));
    for (let k = 0; k < p.count; k += 1) uv.setXY(k, 0.5 + p.getX(k) / across, 1 - (row + 0.03 + 0.94 * Math.min(1, Math.max(0, (p.getZ(k) - front - from) / (to - from)))) / 4);
    tops.push(bar);
  };
  const face = new THREE.PlaneGeometry(wide, NOSE - 0.012).rotateY(Math.PI);
  const cheek = new THREE.PlaneGeometry(deepIn, NOSE - 0.012);
  const strip = new THREE.PlaneGeometry(across, NOSE - 0.008).rotateY(Math.PI);
  for (let i = 0; i < count; i += 1) {
    const y = PIT - rise * (i + 1);                 // this tread's top; the last is the floor itself, under the lowest riser
    const z = z1 - (i + 1) * run;
    const front = z - tread / 2;
    // The riser behind this tread, up to the nosing over it, and the curve at its foot that takes the light.
    const back = front + run + 0.016;
    const line = [[y + rise, back], [y + cove, back]];
    for (let k = 1; k <= 5; k += 1) line.push([y + cove - cove * Math.sin((k / 5) * (Math.PI / 2)), back - cove + cove * Math.cos((k / 5) * (Math.PI / 2))]);
    const long = rise - cove + (cove * Math.PI) / 2;
    const down = (k) => (k === 0 ? 0 : (rise - cove + ((k - 1) / 5) * (cove * Math.PI) / 2) / long);
    const [position, uv] = [[], []];
    for (let k = 0; k + 1 < line.length; k += 1) for (const [side, q] of [[1, k], [-1, k + 1], [-1, k], [1, k], [1, k + 1], [-1, k + 1]]) {
      position.push((side * across) / 2, line[q][0], line[q][1]);
      uv.push(0.5 - side / 2, 1 - (i + 0.01 + 0.98 * down(q)) / count);
    }
    const sheetOf = new THREE.BufferGeometry();
    sheetOf.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    sheetOf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    sheetOf.computeVertexNormals();
    risers.push(sheetOf);
    if (i === count - 1) break;
    // The nosing: a thin worn lip over the lit cells, which lie back between blocks of brown steel.
    pile.put(look.trim, windowed(new THREE.BoxGeometry(across, NOSE - 0.02, 0.012), FLAT), [0, y - NOSE / 2 - 0.004, front + 0.018]);
    pile.put(look.edge, windowed(new THREE.BoxGeometry(across, 0.006, 0.013), [0, 1, 1 - (i + 0.9) / count, 1 - (i + 0.1) / count]), [0, y - 0.003, front + 0.0065]);
    pile.put(look.trim, windowed(new THREE.BoxGeometry(across, 0.006, 0.02), FLAT), [0, y - NOSE + 0.003, front + 0.011]);
    for (let k = 0; k <= CELLS; k += 1) {
      const x = (wide - across) / 2 + k * pitch;
      const own = Math.floor(jit(k, i + 401) * 16);
      pile.put(look.trim, windowed(face.clone(), [own / 16, (own + 1) / 16, 0.5, 1]), [x, y - NOSE / 2, front + 0.002]);
      for (const side of [-1, 1]) pile.put(look.trim, windowed(cheek.clone(), CHEEK), [x + (side * wide) / 2, y - NOSE / 2, front + 0.002 + deepIn / 2], [0, (side * Math.PI) / 2, 0]);
    }
    lit.push(windowed(strip.clone(), [0, 1, (i % 4) / 4, (i % 4 + 1) / 4]).translate(0, y - NOSE / 2, front + 0.002 + deepIn).toNonIndexed());
    // The grating: bars from the nosing to the riser, every other one heavier, crossed by thinner
    // ones, over a dark pan.
    const middle = front + (from + to) / 2;
    for (let k = 0; k <= CELLS * 2; k += 1) {
      const bar = k % 2 ? thin[0] : thin[0] * 2.4;
      const x = (wide - across) / 2 + (k * pitch) / 2;
      flat(bar, to - from, x, y - 0.002, middle, front, i);
      for (const sx of [-1, 1]) sides.push(new THREE.PlaneGeometry(to - from, thin[1]).rotateY((sx * Math.PI) / 2).translate(x + (sx * bar) / 2, y - 0.002 - thin[1] / 2, middle).toNonIndexed());
    }
    for (let k = 0; k < 5; k += 1) {
      const at = front + from + ((k + 0.8) * (to - from)) / 5.6;
      flat(across, thin[0], 0, y - 0.004, at, front, i);
      sides.push(new THREE.PlaneGeometry(across, thin[1]).rotateY(Math.PI).translate(0, y - 0.004 - thin[1] / 2, at - thin[0] / 2).toNonIndexed());
    }
    pile.put(look.pan, new THREE.PlaneGeometry(across, to - from).rotateX(-Math.PI / 2), [0, y - 0.03, middle]);
  }
  merge(well, tops, look.barTop);
  merge(well, sides, look.barSide);
  merge(well, lit, look.cells);
  merge(well, risers, look.riser);
  const fall = -Math.atan2(PIT - UNDER, z1 - z0);
  const length = Math.hypot(PIT - UNDER, z1 - z0);
  // The back of the stair, seen from the floor behind it: a plate along its line, a hand below the treads.
  pile.put(look.stringer, new THREE.BoxGeometry(2 * WELL.step, 0.01, length), [0, (PIT + UNDER) / 2 - 0.22, (z0 + z1) / 2], [fall, 0, 0]);
  // The side plates either side, their edges rubbed bright, bolted; the handrails over them on their
  // posts from the newels up; and iron legs under them. Below the newels the stair's foot is open to
  // either side (plan.js WELL).
  const newel = WELL.newel;
  const held = Math.hypot(PIT - slope(newel), z1 - newel);
  const up = [Math.sin(-fall), Math.cos(-fall)];    // square to the slope: how far back and up
  for (const side of [-1, 1]) {
    const sx = side * WELL.stringer;
    const line = side * (WELL.stringer + 0.002);    // the handrail's line, its inner face no nearer the walker than the side plate's
    pile.put(look.stringer, new THREE.BoxGeometry(0.058, 0.3, length), [side * (WELL.stringer + 0.006), (PIT + UNDER) / 2 - 0.15, (z0 + z1) / 2], [fall, 0, 0]);
    for (const edge of [-1, 1]) {
      const lift = 0.0015;
      pile.put(look.rubbed, new THREE.BoxGeometry(0.004, 0.004, length), [side * (WELL.stringer + 0.006) + edge * 0.0275, (PIT + UNDER) / 2 - 0.15 + (0.15 + lift) * up[1], (z0 + z1) / 2 - (0.15 + lift) * up[0]], [fall, 0, 0]);
    }
    for (let k = 0; k < 12; k += 1) {
      const u = (k + 0.5) / 12;
      pile.put(look.nosing, new THREE.CylinderGeometry(0.014, 0.016, 0.012, 6).rotateZ(Math.PI / 2), [side * (WELL.stringer + 0.038), UNDER + u * (PIT - UNDER) - 0.17, z0 + u * (z1 - z0)]);
    }
    const middle = [line, slope((newel + z1) / 2) + 0.95, (newel + z1) / 2];
    const copper = side > 0 ? look.copper : look.copperRight;
    pile.put(copper, new THREE.CylinderGeometry(0.026, 0.026, held, 24, 1, true).rotateX(Math.PI / 2), middle, [fall, 0, 0]);
    pile.put(copper, new THREE.SphereGeometry(0.026, 18, 10), [line, slope(newel) + 0.95, newel]);
    // The rail is drawn in lengths, a slim sleeve over each joint; its posts, darker, come up into it.
    for (const u of [0.2, 0.47, 0.74]) {
      const z = newel + u * (z1 - newel);
      pile.put(copper, turned([[0.0262, -0.035], [0.0276, -0.0325], [0.0276, 0.0325], [0.0262, 0.035]], 24).rotateX(Math.PI / 2), [line, slope(z) + 0.95, z], [fall, 0, 0]);
    }
    const post = (z, r) => {
      const [foot, head] = [slope(z) - 0.02, slope(z) + 0.94];
      pile.bar(look.patina, [line, foot, z], [line, head, z], r, 16);
    };
    post(newel, 0.0225);
    for (let k = 1; k <= 4; k += 1) post(newel + k * ((z1 - 0.15 - newel) / 4), 0.018);
    for (const z of [z0 + (z1 - z0) * 0.34, z0 + (z1 - z0) * 0.72]) {
      const top = UNDER + ((z - z0) / (z1 - z0)) * (PIT - UNDER) - 0.32;
      pile.put(mats.iron, bevelled(0.07, top - UNDER, 0.07, 0.008), [sx, (top + UNDER) / 2, z]);
      pile.put(mats.iron, bevelled(0.16, 0.03, 0.16, 0.006), [sx, UNDER + 0.015, z]);
    }
  }
  // The well's mouth: plates of brown steel between lips, lit from the level below; its outer faces.
  const mid = (z0 + z1) / 2;
  const long = z1 - z0;
  for (const side of [-1, 1]) {
    const plate = new THREE.BoxGeometry(0.02, deep, long);
    if (side < 0) windowed(plate, [1, 0, 0, 1]);      // lit alike on both sides: its picture runs from the foot to the head
    pile.put(look.coaming, plate, [side * (WELL.wall + 0.01), PIT - deep / 2, mid]);
    // The angle irons its bars rest in: along the plate, across the head, and along the
    // coaming as far as where the handrail comes up past it.
    pile.put(look.coaming, windowed(new THREE.BoxGeometry(0.075, 0.007, long), side < 0 ? [1, 0, 0.45, 0.75] : [0, 1, 0.45, 0.75]), [side * (WELL.wall - 0.037), CEIL - 0.015, mid]);
    pile.put(look.coaming, windowed(new THREE.BoxGeometry(WELL.wall - WELL.half, 0.007, 0.06), [0.9, 1, 0.45, 0.75]), [side * (WELL.wall + WELL.half) / 2, CEIL - 0.015, z1 - 0.03]);
    pile.put(look.coaming, windowed(new THREE.BoxGeometry(0.045, 0.007, 1.3), [0.8, 1, 0.45, 0.75]), [side * (WELL.half - 0.026), PIT - 0.018, 3.35]);
    // The coaming in the pit's floor (deck.js) faced from below: its inner face, and over the grating beside it.
    const lined = WELL.head - DECK + 0.05;
    pile.put(look.coaming, windowed(new THREE.BoxGeometry(0.004, 0.21, lined), [0.8, 1, 0, 1]), [side * (WELL.half - 0.004), PIT + 0.017, WELL.head + 0.02 - lined / 2]);
    pile.put(look.lining, windowed(new THREE.PlaneGeometry(WELL.wall - WELL.half + 0.01, long).rotateX(Math.PI / 2), side > 0 ? [0, 0.5, 0, 1] : [0.5, 1, 0, 1]), [side * (WELL.wall + WELL.half) / 2, PIT - 0.026, mid]);
    pile.put(look.coaming, windowed(new THREE.PlaneGeometry(WELL.wall - WELL.half + 0.01, lined + 0.2).rotateX(-Math.PI / 2), [0.9, 1, 0, 1]), [side * (WELL.wall + WELL.half) / 2, PIT - 0.084, WELL.head - 0.08 - lined / 2]);
  }
  pile.put(look.coaming, new THREE.BoxGeometry(2 * WELL.wall, deep, 0.02), [0, PIT - deep / 2, z1 + 0.012]);
  pile.put(look.coaming, new THREE.BoxGeometry(2 * WELL.wall + 0.06, deep, 0.12), [0, PIT - deep / 2, z0 - 0.06]);
  const studs = WELL.wall - 0.13;                   // the bolts along the foot's lintel, either side of the middle
  for (let k = 0; k < 7; k += 1) pile.put(look.nosing, new THREE.SphereGeometry(0.018, 8, 5), [-studs + (k * studs) / 3, PIT - deep / 2, z0 + 0.005]);
  // The rail along the well's two sides, from where it comes out from under the platform's drum
  // to its head; its inner end is open, where the stairs go on down under the platform, and a
  // little in from the cut's edges, clear of the feet that walk along them.
  const top = PIT + 0.95;
  const r0 = Math.max(z0, DECK + 0.4);
  for (const sx of [-WELL.rail, WELL.rail]) {
    for (const z of [r0, (r0 + z1) / 2, z1]) {
      pile.bar(look.patina, [sx, PIT, z], [sx, top, z], 0.024, 12);
      pile.put(look.copper, new THREE.SphereGeometry(0.03, 12, 8), [sx, top, z]);
      pile.put(look.patina, new THREE.CylinderGeometry(0.029, 0.029, 0.045, 12), [sx, top - 0.05, z]);
    }
    pile.bar(look.copper, [sx, top, r0], [sx, top, z1], 0.029, 14);
    pile.bar(look.copper, [sx, PIT + 0.5, r0], [sx, PIT + 0.5, z1], 0.018, 10);
  }
  pile.done();
  well.traverse((part) => { part.userData.shaded = true; });  // its light is drawn in: the room's shade (worn.js shadeRoom), a hand's width across, would only black out treads this close
}

///////////////
// Overhead
///////////////

// The grating overhead, seen from beneath: real bars standing on edge against the room above, on
// radial joists and two ring beams of brown steel; the long light panels in their frames, lighting
// the steel beside them; and the underside of the platform, a six-sided dish of riveted plates with
// the rotor's column coming down out of it.
function overhead(room, mats, pile, look) {
  // The grating: bars both ways, cut where they meet the wall, the platform and the opening over the stairs.
  const [sin, cos] = [Math.sin(STAIR), Math.cos(STAIR)];
  const open = (x, z) => {
    const r = Math.hypot(x, z);
    const [out, side] = [x * sin + z * cos, x * cos - z * sin];
    return r < ROOM + 0.04 && r > 3.62 && !(out > WELL.foot && out < WELL.head + 0.02 && (Math.abs(side) < WELL.half || (Math.abs(side) > WELL.wall - 0.012 && Math.abs(side) < WELL.wall + 0.03)));
  };
  let blades = { position: [], normal: [], uv: [] };
  const corner = (x, y, z, n) => {
    blades.position.push(x, y, z);
    blades.normal.push(...n);
    blades.uv.push(0.5 + x / (2 * ROOM), 0.5 - z / (2 * ROOM));
  };
  const blade = (c, a, b, turned, [y, tall]) => {
    const half = 0.0032;
    const at = (u, v, h) => (turned ? [v, h, u] : [u, h, v]);
    for (const [v0, v1, h0, h1, n] of [[c - half, c + half, y - tall, y - tall, [0, -1, 0]], [c - half, c - half, y, y - tall, turned ? [-1, 0, 0] : [0, 0, -1]], [c + half, c + half, y - tall, y, turned ? [1, 0, 0] : [0, 0, 1]]]) {
      const [p, q, r, t] = [at(a, v0, h0), at(b, v0, h0), at(b, v1, h1), at(a, v1, h1)];
      const [e, f] = [[0, 1, 2].map((k) => q[k] - p[k]), [0, 1, 2].map((k) => r[k] - p[k])];
      const out = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
      for (const point of out < 0 ? [p, r, q, p, t, r] : [p, q, r, p, r, t]) corner(...point, n);
    }
  };
  const bars = (inside, mesh, at) => {
    blades = { position: [], normal: [], uv: [] };
    for (const turned of [false, true]) for (let c = -Math.floor(ROOM / mesh) * mesh; c < ROOM; c += mesh) {
      let from = null;
      for (let u = -ROOM - 0.05; u <= ROOM + 0.06; u += 0.02) {
        const here = turned ? inside(c, u) : inside(u, c);
        const edge = () => {                        // just where the opening's edge crosses it
          let [out, into] = here ? [u - 0.02, u] : [u, u - 0.02];
          for (let k = 0; k < 6; k += 1) {
            const mid = (out + into) / 2;
            if (turned ? inside(c, mid) : inside(mid, c)) into = mid;
            else out = mid;
          }
          return into;
        };
        if (here && from === null) from = edge();
        if (!here && from !== null) {
          blade(c, from, edge(), turned, at);
          from = null;
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(blades[name], n));
    return geometry;
  };
  room.add(new THREE.Mesh(bars(open, 0.086, [CEIL, 0.01]), look.grating));
  // Radial joists, clear of the stairs' shaft, and two ring beams, open where the stairs come down.
  const web = new THREE.BoxGeometry(0.03, 0.2, ROOM - DISH);
  const flange = bevelled(0.13, 0.02, ROOM - DISH, 0.004);
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * TAU;
    if (Math.abs(a - STAIR) < Math.asin((WELL.wall + 0.07) / DISH)) continue;
    const at = (y) => polar(a, (ROOM + DISH) / 2, y);
    pile.put(look.beam, k % 2 ? flange : web, at(k % 2 ? CEIL - 0.035 : CEIL - 0.11), [0, a, 0]);
    if (k % 2 === 0) pile.put(look.beam, flange, at(CEIL - 0.21), [0, a, 0]);
  }
  for (const r of [5.3, 6.5]) {
    const gap = Math.asin((WELL.half + 0.1) / r);
    const start = STAIR + gap;
    const arc = TAU - 2 * gap;
    for (const [side, material] of [[1, look.ring], [-1, look.ringBack]]) {
      const hoop = new THREE.CylinderGeometry(r + side * 0.012, r + side * 0.012, 0.225, 96, 1, true, start, arc);
      const uv = hoop.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, (start + uv.getX(i) * arc) / TAU);
      pile.put(material, hoop, [0, CEIL - 0.1175, 0]);
    }
    const lip = new THREE.RingGeometry(r - 0.065, r + 0.065, 96, 1, 0, arc).rotateX(Math.PI / 2);
    pile.put(look.rust, lip, [0, CEIL - 0.23, 0], [0, STAIR - (Math.PI / 2 - arc - gap), 0]);
    // Where each deep joist crosses it, a plate under the two of them and four bolts.
    const stud = new THREE.ConeGeometry(0.014, 0.012, 6, 1, true).rotateX(Math.PI);
    for (let k = 0; k < 24; k += 2) {
      const a = (k / 24) * TAU;
      if (Math.abs(a - STAIR) < gap + 0.06) continue;
      pile.put(look.beam, faces(new THREE.BoxGeometry(0.2, 0.012, 0.17), [0, 1, 3, 4, 5]), polar(a, r, CEIL - 0.236), [0, a, 0]);
      for (const s of [-1, 1]) for (const e of [-0.055, 0.055]) pile.put(mats.steel, stud, polar(a + (s * 0.075) / r, r + e, CEIL - 0.247));
    }
  }
  // The light panels: a milky diffuser set up inside a steel frame, its ends capped.
  const glass = [];
  for (const { a, r0, r1 } of strips) {
    const long = r1 - r0 + 0.04;
    const middle = (r0 + r1) / 2;
    const across = [Math.cos(a), -Math.sin(a)];
    glass.push(new THREE.PlaneGeometry(0.235, long).rotateX(Math.PI / 2).rotateY(a).translate(...polar(a, middle, PIT - 0.1)).toNonIndexed());
    for (const side of [-1, 1]) {
      const [x, , z] = polar(a, middle, 0);
      pile.put(look.frame, faces(new THREE.BoxGeometry(0.026, 0.085, long + 0.05), [0, 1, 3]), [x + side * 0.13 * across[0], PIT - 0.105, z + side * 0.13 * across[1]], [0, a, 0]);
    }
    for (const r of [r0 - 0.03, r1 + 0.03]) pile.put(look.frame, faces(new THREE.BoxGeometry(0.28, 0.085, 0.026), [3, 4, 5]), polar(a, r, PIT - 0.105), [0, a, 0]);
  }
  soffit(pile, look, glass);
  merge(room, glass, look.diffuser);
  const veil = above(room, look);
  // The cans of the smaller lamps between them that shine up through the pit's floor.
  const can = new THREE.CylinderGeometry(0.15, 0.11, 0.15, 16);
  for (let i = 0; i < 18; i += 1) {
    const a = ((i + 0.5) / 18) * TAU;
    if (Math.abs(a - STAIR) < 0.22) continue;
    pile.put(look.frame, can, polar(a, 5.9, CEIL - 0.1));
  }
  // The platform's underside: a six-sided dish, its corners at 30 degrees and every 60 from there
  // as the console's are, ribbed, piped, with a lit seam, riveted hatches and glowing vents. The
  // face the stair comes down under is left open to the platform's dark underside, so a head
  // going down the stair passes under the platform's edge with room to spare.
  const turn = Math.PI / 6;
  const foot = 1.75;                                // the dish's bottom, from the middle
  const drop = 0.6;                                 // how far the dish hangs below the platform
  const reach = (y) => foot + ((DISH - foot) * (y - (PIT - drop))) / drop;
  const over = turn + Math.PI / 6 + (Math.PI / 3) * Math.round((STAIR - turn - Math.PI / 6) / (Math.PI / 3));  // the middle of the face over the stair
  const shut = (b) => Math.abs(Math.atan2(Math.sin(b - over), Math.cos(b - over))) > 0.1;
  const dish = new THREE.CylinderGeometry(DISH, foot, drop, 5, 1, true, over + Math.PI / 6, (TAU * 5) / 6);
  const plates = dish.attributes.uv;
  for (let i = 0; i < plates.count; i += 1) plates.setX(i, (plates.getX(i) * 5) / 6);  // its picture is six faces round: keep each face's one
  const facets = dish.toNonIndexed();
  facets.computeVertexNormals();                    // flat faces, each its own light
  pile.put(look.dish, facets, [0, PIT - drop / 2, 0]);
  pile.put(look.hub, new THREE.CircleGeometry(foot, 6).rotateX(Math.PI / 2), [0, PIT - drop, 0]);
  const edge = Math.atan2(drop, DISH - foot);
  const face = Math.atan2(drop, (DISH - foot) * Math.cos(turn));
  for (let k = 0; k < 6; k += 1) {
    const a = turn + (k * TAU) / 6;
    pile.put(look.beam, bevelled(0.14, 0.09, Math.hypot(DISH - foot, drop) + 0.05, 0.014), polar(a, (DISH + foot) / 2, PIT - drop / 2 - 0.05), [-edge, a, 0, 'YXZ']);
    const b = a + turn;
    if (!shut(b)) continue;
    const r = 3.0;
    const y = PIT - drop + (drop * (r / Math.cos(turn) - foot)) / (DISH - foot);
    pile.put(mats.iron, bevelled(0.95, 0.03, 0.62, 0.01), polar(b, r, y - 0.035), [-face, b, 0, 'YXZ']);
    for (const sx of [-0.4, 0.4]) pile.put(mats.brass, new THREE.SphereGeometry(0.03, 10, 6), polar(b + sx / r, r, y - 0.06));
  }
  for (let k = 0; k < 6; k += 1) {
    const a = turn + (k * TAU) / 6;
    if (shut(a + turn)) pile.bar(look.seam, polar(a, reach(PIT - 0.3) + 0.004, PIT - 0.3), polar(a + TAU / 6, reach(PIT - 0.3) + 0.004, PIT - 0.3), 0.012, 5);
  }
  for (let k = 0; k < 6; k += 1) {
    const a = turn + (k * TAU) / 6 + 0.14;
    pile.bar(look.redPipe, polar(a, foot + 0.12, PIT - drop), polar(a, DISH - 0.25, PIT - 0.08), 0.035, 12);
    pile.bar(look.copper, polar(a + 0.06, foot + 0.15, PIT - drop), polar(a + 0.04, DISH - 0.3, PIT - 0.1), 0.02, 9);
  }
  // The rotor's green, leaking round its collar through a slot between two brass lips.
  pile.put(look.rotor, new THREE.RingGeometry(0.8, 0.835, 64).rotateX(Math.PI / 2), [0, PIT - drop - 0.004, 0]);
  for (const r of [0.79, 0.85]) pile.put(mats.brass, new THREE.TorusGeometry(r, 0.012, 5, 44).rotateX(Math.PI / 2), [0, PIT - drop - 0.006, 0]);
  return { veil };
}

// What one down here sees through the opening over the stair, and only from below: the console room in
// the level's own dusk, darker and browner than one finds it on climbing out.
function above(room, look) {
  const frame = new THREE.Group();
  frame.rotation.y = STAIR;
  room.add(frame);
  const long = WELL.head - WELL.foot + 0.06;
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2 * WELL.half - 0.012, long).rotateX(Math.PI / 2), look.veil);
  veil.position.set(0, PIT + 0.004, WELL.foot + long / 2);
  veil.name = 'under-dusk';
  veil.renderOrder = 3;
  frame.add(veil);
  return veil;
}

// The underside of the trough the deck is set down in under the walkway to the doors (deck.js), which
// hangs lowest of all overhead: plates of brown steel on ribs, between lips, with two light panels let
// into it.
const SOFFIT = PIT - 0.5;
function soffit(pile, look, glass) {
  const z0 = HOLE.z0 - 0.03;
  const reach = (x) => Math.sqrt((ROOM - 0.02) ** 2 - x * x);
  const strip = (2 * HOLE.x) / 6;
  for (let k = 0; k < 6; k += 1) {
    const x = -HOLE.x + (k + 0.5) * strip;
    const long = reach(Math.abs(x) + strip / 2) - z0;
    if (k === 1 || k === 4) {
      for (const side of [-1, 1]) pile.put(look.beam, new THREE.BoxGeometry(strip / 2 - 0.14, 0.03, long), [x + side * (strip / 4 + 0.07), SOFFIT, z0 + long / 2]);
      glass.push(new THREE.PlaneGeometry(0.235, long - 0.5).rotateX(Math.PI / 2).translate(x, SOFFIT + 0.004, z0 + long / 2).toNonIndexed());
      for (const end of [0, 1]) pile.put(look.beam, new THREE.BoxGeometry(0.3, 0.03, 0.27), [x, SOFFIT, end ? z0 + long - 0.13 : z0 + 0.13]);
      for (const side of [-1, 1]) pile.put(look.frame, bevelled(0.026, 0.05, long, 0.005), [x + side * 0.13, SOFFIT - 0.02, z0 + long / 2]);
    } else pile.put(look.beam, bevelled(strip - 0.012, 0.03, long, 0.005), [x, SOFFIT, z0 + long / 2]);
  }
  for (let z = z0 + 0.05; z < ROOM - 0.4; z += 0.82) {
    const half = Math.min(HOLE.x, reach(0) > z ? Math.sqrt((ROOM - 0.02) ** 2 - z * z) : 0);
    pile.put(look.beam, bevelled(2 * half, 0.05, 0.07, 0.01), [0, SOFFIT - 0.035, z]);
    for (let x = -half + 0.12; x < half; x += 0.31) pile.put(look.block, new THREE.SphereGeometry(0.013, 7, 4), [x, SOFFIT - 0.061, z]);
  }
  for (const side of [-1, 1]) {
    const long = reach(HOLE.x) - z0;
    pile.put(look.beam, new THREE.BoxGeometry(0.02, 0.46, long), [side * (HOLE.x + 0.045), PIT - 0.29, z0 + long / 2]);
    pile.put(look.worn, bevelled(0.05, 0.012, long, 0.003), [side * (HOLE.x + 0.03), SOFFIT - 0.02, z0 + long / 2]);
  }
  pile.put(look.beam, new THREE.BoxGeometry(2 * HOLE.x + 0.1, 0.46, 0.02), [0, PIT - 0.29, z0]);
  // The two long lights that hang either side of it (deck.js), each boxed in from below.
  for (const side of [-1, 1]) {
    const long = reach(2.24) - z0 - 0.3;
    const z = z0 + 0.3 + long / 2;
    glass.push(new THREE.PlaneGeometry(0.2, long).rotateX(Math.PI / 2).translate(side * 2.1, PIT - 0.43, z).toNonIndexed());
    for (const edge of [-1, 1]) pile.put(look.frame, bevelled(0.03, 0.1, long, 0.006), [side * 2.1 + edge * 0.115, PIT - 0.4, z]);
    for (const end of [-1, 1]) pile.put(look.frame, bevelled(0.26, 0.1, 0.03, 0.006), [side * 2.1, PIT - 0.4, z + (end * long) / 2]);
  }
}

// Limbs of coral under the grating, carrying on from the foot of each strut in the room above: one
// along the underside toward the platform, one sweeping out toward the wall, thinning to a tip that
// curls up in a hook, with a second lobe down its near side that leaves a deep fold between them.
function strutRoots(pile, look) {
  for (let i = 0; i < 6; i += 1) {
    const { a, r: R } = STRUTS[i];
    const inward = [[R, PIT + 0.02, 0], [R - 0.05, CEIL - 0.14, 0.01], [R - 0.5, CEIL - 0.3, 0.03], [R - 1.05, CEIL - 0.3, 0.06], [R - 1.7, PIT - 0.16, 0.07]];
    pile.grow(look.bone, inward.map(([r, y, s]) => polar(a + s, r, y)), 0.31, 0.08, 20, 12, i * 1.3);
    const side = i % 2 ? 1 : -1;
    if (Math.abs(a + side * 0.1 - STAIR) <= 0.3) continue;
    const arm = [[0, 0.07, 0], [0.1, -0.12, 0], [0.55, -0.35, 0.03], [1.15, -0.42, 0.085], [1.6, -0.38, 0.125], [1.86, -0.26, 0.15], [2.0, -0.1, 0.165]];
    const lobe = [[0.06, 0.05, 0.018], [0.17, -0.12, 0.03], [0.5, -0.3, 0.046], [1.0, -0.39, 0.08], [1.4, -0.41, 0.108]];
    const placed = (points) => points.map(([r, y, s]) => polar(a + side * s, R + r, CEIL + y));
    pile.grow(look.bone, placed(arm), 0.34, 0.052, 40, 16, i * 2.1);
    pile.grow(look.bone, placed(lobe), 0.2, 0.05, 26, 12, i * 2.1 + 4);
  }
}

///////////////
// The roots
///////////////

// The rotor's roots: its glass column coming down from the platform into a cage of coral that
// grips the floor, and at the bottom of it the engine's golden heart, turning in brass rings.
function roots(room, mats, pile, look) {
  const top = PIT - 0.6;
  const base = UNDER + 1.1;
  // The collar over the glass and the dish it stands in, turned brass.
  pile.put(mats.brass, turned([[0.44, -0.2], [0.6, -0.2], [0.63, -0.185], [0.62, -0.16], [0.66, -0.145], [0.7, -0.09], [0.7, -0.06], [0.74, -0.045], [0.74, -0.01], [0.7, 0]].map(([r, y]) => [r, y]), 40), [0, top, 0]);
  pile.put(mats.brass, turned([[0.3, 0], [0.5, 0], [0.56, 0.03], [0.6, 0.075], [0.66, 0.09], [0.67, 0.115], [0.64, 0.14], [0.5, 0.145], [0.42, 0.12], [0.3, 0.12]], 40), [0, base, 0]);
  for (const y of [top - 0.45, top - 0.95, base + 0.35]) pile.put(look.copper, new THREE.TorusGeometry(0.47, 0.026, 9, 40).rotateX(Math.PI / 2), [0, y, 0]);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    pile.bar(k % 2 ? look.copper : mats.brass, polar(a, 0.47, base + 0.14), polar(a, 0.47, top - 0.18), 0.016, 9);
    for (const y of [top - 0.45, top - 0.95, base + 0.35]) pile.put(mats.brass, new THREE.SphereGeometry(0.032, 8, 5), polar(a, 0.475, y));
  }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, top - base - 0.32, 40, 1, true), look.glass);
  glass.position.y = (top + base) / 2 - 0.02;
  room.add(glass);
  // The crystals inside the column, rising and falling with the rotor above.
  const crystals = new THREE.Group();
  room.add(crystals);
  const bits = [];
  for (const [x, z, r, h] of [[0, 0, 0.07, 0.4], [0.15, 0, 0.045, 0.3], [-0.15, 0.03, 0.045, 0.33], [0.02, 0.15, 0.04, 0.28], [-0.04, -0.15, 0.04, 0.25], [0.1, -0.1, 0.03, 0.2], [-0.1, 0.12, 0.03, 0.22]]) {
    for (const piece of [new THREE.CylinderGeometry(r, r * 1.15, h, 6).translate(x, top - 0.22 - h / 2, z), new THREE.CylinderGeometry(r * 1.15, 0, r * 2.6, 6).translate(x, top - 0.22 - h - r * 1.3, z)]) {
      const facets = piece.toNonIndexed();
      facets.computeVertexNormals();
      bits.push(facets);
    }
  }
  merge(crystals, bits, look.shard);
  // The heart: a ball of golden light inside a cradle of brass, three rings turning round it.
  const heart = new THREE.Group();
  heart.position.y = (UNDER + 0.16 + base) / 2;
  room.add(heart);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 3), look.heart);
  heart.add(core);
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 2), look.aura);
  heart.add(shell);
  const halo = glow(heart, '#FFB450', 2.4, 0, 0, 0, 0.9);
  const spark = glow(heart, '#FFFFFF', 0.9, 0, 0, 0, 1);
  const gyro = [0.35, 0.4, 0.45].map((r, i) => {
    const hoop = new THREE.Group();
    heart.add(hoop);
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.019, 7, 40), i === 1 ? look.copper : mats.brass);
    band.rotation.x = i === 0 ? Math.PI / 2 : 0;
    band.rotation.y = i === 2 ? Math.PI / 2 : 0;
    hoop.add(band);
    return hoop;
  });
  pile.put(look.beam, turned([[1.17, 0], [1.17, 0.04], [1.12, 0.055], [1.02, 0.1], [0.98, 0.13], [0.94, 0.16], [0.0, 0.16]], 48), [0, UNDER, 0]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.92, 0.03, 8, 48).rotateX(Math.PI / 2), [0, UNDER + 0.165, 0]);
  pile.put(look.copper, new THREE.TorusGeometry(0.6, 0.014, 6, 40).rotateX(Math.PI / 2), [0, UNDER + 0.165, 0]);
  for (let k = 0; k < 12; k += 1) pile.put(mats.brass, new THREE.SphereGeometry(0.022, 8, 5), polar((k / 12) * TAU, 1.07, UNDER + 0.085));
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + 0.4;
    pile.bar(mats.brass, polar(a, 0.85, UNDER + 0.16), polar(a, 0.6, base + 0.04), 0.026, 12);
    pile.put(mats.brass, new THREE.SphereGeometry(0.045, 12, 8), polar(a, 0.845, UNDER + 0.18));
  }
  // The cage of coral: roots from the dish, swelling out round the heart and gripping the floor,
  // then running off across it.
  for (let k = 0; k < CAGE.roots; k += 1) {
    const a = (k / CAGE.roots) * TAU + CAGE.from;
    const twist = k % 2 ? CAGE.twist : -CAGE.twist;
    pile.grow(look.root, [...CAGE.path, [1.38, PIT - UNDER - 0.42, 1.05]].map(([r, h, s]) => polar(a + twist * s, r, UNDER + h)), 0.19, 0.165, 28, 12, k * 1.9, 0.7, 0.5);
    // A thin strand off the back of each, feeling its way up to the dish.
    pile.grow(look.root, [[0.35, 1.5, 1.35], [0.5, 1.36, 1.66], [0.62 + 0.2 * jit(k, 8), 1.3, 2.0], [0.7 + 0.2 * jit(k, 8), 1.4, PIT - UNDER - 0.42]].map(([s, r, h]) => polar(a + twist * s + 0.1 * (k % 2 ? 1 : -1), r, UNDER + h)), 0.06, 0.035, 12, 6, k * 5.3, 0.6, 1.2);
    // Its toes, spread over the plates and gone down between them.
    for (const [off, far] of [[-0.2, 0.75 + 0.2 * jit(k, 5)], [0.06, 0.95 + 0.25 * jit(k, 6)], [0.27, 0.6 + 0.2 * jit(k, 7)]]) {
      const reach = Math.abs(a + off - STAIR) < 0.6 ? 0.45 : far;   // short of the stair's foot
      pile.grow(look.root, [[1.5, 0.24, 0], [1.7, 0.12, off * 0.4], [1.75 + reach * 0.3, 0.05, off * 0.6 + 0.05 * (jit(k, off * 9) - 0.5)], [1.75 + reach * 0.62, 0.035, off * 1.05 - 0.09 * (jit(k, off * 7) - 0.5)], [1.75 + reach * 0.88, 0.02, off * 1.0], [1.75 + reach * 1.04, -0.05, off * 1.12]].map(([r, h, s]) => polar(a + s, r, UNDER + h)), 0.165, 0.016, 20, 9, k * 3.1 + reach);
    }
  }
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * TAU + 0.5 + jit(k) * 0.3;
    const reach = 2.8 + jit(k, 2) * 1.6;
    const wander = (jit(k, 3) - 0.5) * 0.5;
    const path = [[1.5, UNDER - 0.12, 0], [1.85, UNDER + 0.03, wander * 0.15], [2.3, UNDER + 0.05, wander * 0.45], [reach - 0.6, UNDER + 0.05, wander], [reach, UNDER - 0.1, wander * 1.3]];
    if (Math.abs(a + wander - STAIR) < 0.25) continue;
    pile.grow(look.root, path.map(([r, y, s]) => polar(a + s, r, y)), 0.16, 0.035, 24, 10, k * 2.7, 0, 0, 0.3);
  }
  return { crystals, heart, core, shell, halo, spark, gyro };
}

///////////////
// Cables
///////////////

// Cables: hung in loops from the platform's underside to the joists, dropped from the collar to
// the floor and run across it to the wall, and a few left dangling, one of them live. The
// dangling ones are kept apart so they can sway.
function cables(room, mats, pile, look) {
  const kinds = [look.rubber, look.flexRed, look.flexOchre, look.flexSlate];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU + jit(i) * 0.3;
    const out = jit(i, 1) > 0.5 ? 6.5 : 5.4;
    const b = a + (jit(i, 2) - 0.5) * 0.5;
    if (Math.abs(b - STAIR) < 0.6 || Math.abs(a - STAIR) < 0.6) continue;
    if ([a, b].some((c) => Math.abs(out * Math.sin(c)) < HOLE.x + 0.2 && Math.cos(c) > 0)) continue;   // clear of the trough under the walkway, which hangs lower
    // Each loop sags as far as it would, short of where it would hang over HANG.
    const headroom = (p, q, thick) => Math.min(p[1], q[1]) - HANG - thick;
    const from = polar(a, DISH - 0.25, PIT - 0.08);
    const to = polar(b, out, CEIL - 0.2);
    const thick = 0.025 + jit(i, 4) * 0.02;
    pile.put(mats.iron, bevelled(0.1, 0.1, 0.1, 0.01), to, [0, b, 0]);     // the box it goes into on its beam
    pile.cable(kinds[i % 4], sagging(from, to, Math.min(0.35 + jit(i, 3) * 0.3, headroom(from, to, thick))), thick);
    if (i % 3 === 0) {
      const [p, q] = [polar(a + 0.04, DISH - 0.3, PIT - 0.1), polar(b + 0.05, out, CEIL - 0.2)];
      pile.put(mats.iron, bevelled(0.08, 0.08, 0.08, 0.008), q, [0, b + 0.05, 0]);
      pile.cable(kinds[(i + 1) % 4], sagging(p, q, Math.min(0.45 + jit(i, 5) * 0.3, headroom(p, q, 0.018))), 0.018);
    }
  }
  // From the collar down and away across the floor to the wall, in three bundles.
  for (const [n, a0] of BUNDLES) {
    for (let j = 0; j < n; j += 1) {
      const a = a0 + j * 0.09;
      const lift = 0.03 + j * 0.035;
      const end = a + (j - n / 2) * 0.02 + 0.08;
      const path = [polar(a, 1.3, PIT - 0.58), polar(a + 0.04, 1.55, PIT - 1.0), polar(a + 0.08, 1.7, UNDER + 1.0), polar(a + 0.1, 2.05, UNDER + lift + 0.04), polar(a + 0.14, 4.2, UNDER + lift), polar(end, 5.9, UNDER + lift), polar(end, ROOM - 0.15, UNDER + lift), polar(end, ROOM - 0.12, UNDER + 0.9)];
      pile.cable(kinds[(j + n) % 4], path, 0.032 - j * 0.003, 34, 8);
      // Each goes up into a junction box on the wall, through a brass gland.
      const box = polar(end, ROOM - 0.1, UNDER + 0.98);
      pile.put(mats.iron, bevelled(0.17, 0.2, 0.13, 0.012), box, [0, end, 0]);
      pile.put(look.slate, bevelled(0.135, 0.165, 0.014, 0.005), polar(end, ROOM - 0.17, UNDER + 0.98), [0, end, 0]);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pile.put(mats.brass, new THREE.SphereGeometry(0.008, 7, 4), polar(end + (sx * 0.056) / ROOM, ROOM - 0.178, UNDER + 0.98 + sy * 0.07));
      pile.put(mats.brass, turned([[0.036, 0], [0.046, 0.006], [0.046, 0.032], [0.056, 0.038], [0.056, 0.05]], 12), polar(end, ROOM - 0.12, UNDER + 0.835));
    }
  }
  // The dangling ones: each hangs from a joist and swings about where it is hung.
  const hung = [];
  for (const [a, r, drop] of DANGLING) {
    const at = polar(a, r, CEIL - 0.22);
    const pivot = new THREE.Group();
    pivot.position.set(...at);
    room.add(pivot);
    // It comes out of a box bolted up under the grating.
    pile.put(mats.iron, bevelled(0.15, 0.09, 0.15, 0.012), [at[0], CEIL - 0.175, at[2]], [0, a, 0]);
    pile.put(mats.iron, new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), [at[0], CEIL - 0.065, at[2]]);
    pile.put(mats.brass, new THREE.CylinderGeometry(0.036, 0.031, 0.04, 12), [at[0], CEIL - 0.235, at[2]]);
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.04, -drop * 0.4, 0.02], [-0.03, -drop * 0.8, 0.01], [0.02, -drop, -0.04]].map((p) => new THREE.Vector3(...p)));
    pivot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.022, 8, false), hung.length % 2 ? look.flexRed : look.rubber));
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.06, 12), look.copperBright.clone());
    tip.material.emissive = new THREE.Color('#000000');
    tip.position.set(0.02, -drop - 0.03, -0.04);
    pivot.add(tip);
    const lamp = glow(pivot, '#FFFFFF', 0.22, 0.02, -drop - 0.06, -0.04, 0);
    const sparks = glow(pivot, '#BFE8FF', 0.5, 0.02, -drop - 0.05, -0.04, 0);
    const crackle = glow(pivot, '#FFFFFF', 0.18, 0.02, -drop - 0.05, -0.04, 0);
    hung.push({ pivot, phase: a * 3.1, tip, lamp, sparks, crackle, drop, facing: a + Math.PI });
  }
  // A brass tag on each, with the name of the session it is wired to: one canvas, a row each.
  const names = canvasTex(512, 64 * hung.length, (pen, w, h) => {
    pen.fillStyle = '#B8903E';
    pen.fillRect(0, 0, w, h);
  });
  const brass = std('#FFFFFF', { rough: 0.45, metal: 0.4, emissive: '#FFFFFF', ei: 0.3, side: THREE.DoubleSide });
  brass.map = names;
  brass.emissiveMap = names;
  hung.forEach((cable, i) => {
    const plate = new THREE.PlaneGeometry(0.4, 0.05);
    const uv = plate.attributes.uv;
    for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / hung.length);
    const tag = new THREE.Mesh(plate, brass);
    tag.position.set(0.02 + 0.034 * Math.sin(cable.facing), -cable.drop + 0.16, -0.03 + 0.034 * Math.cos(cable.facing));
    tag.rotation.y = cable.facing;
    // Held on its hose by a brass band behind it, and by two cords from a second one higher up.
    const ties = stack(tag);
    for (const y of [0, 0.17]) ties.put(mats.brass, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), [0, y, -0.034]);
    for (const side of [-1, 1]) ties.bar(look.rope, [side * 0.185, 0.02, 0.001], [side * 0.026, 0.17, -0.03], 0.0035, 5);
    ties.done();
    tag.visible = false;
    cable.pivot.add(tag);
    cable.tag = tag;
  });
  const live = hung[2];
  return { hung, sparks: live.sparks, crackle: live.crackle, names, listed: '' };
}

// Paint each cable's tag with the name of its session.
function label(wires, sessions) {
  const pen = wires.names.image?.getContext?.('2d');
  if (!pen) return;
  const { width: w } = wires.names.image;
  wires.hung.forEach((cable, i) => {
    const y = i * 64;
    const face = pen.createLinearGradient(0, y, 0, y + 64);
    face.addColorStop(0, '#E8C878');
    face.addColorStop(0.5, '#B8903E');
    face.addColorStop(1, '#8A6828');
    pen.fillStyle = face;
    pen.fillRect(0, y, w, 64);
    pen.strokeStyle = '#5A3E14';
    pen.lineWidth = 4;
    pen.strokeRect(6, y + 6, w - 12, 52);
    const name = sessions[i]?.name ?? '';
    if (name) text(pen, name.toUpperCase(), w / 2, y + 44, { font: fitFont(pen, name.toUpperCase(), w * 0.86, 30, FACE, 600, 2), color: '#2A1A08', align: 'center', track: '2px' });
    cable.tag.visible = !!name;
  });
  wires.names.needsUpdate = true;
}

// Light each dangling cable by the session it is wired to: working pulses teal and crackles,
// blocked goes red on the cloister bell's stroke, done is gold, idle is dim. With no session
// berthed, one cable sparks now and then, as it always has.
const LIGHT = { working: new THREE.Color('#3FE8D8'), blocked: new THREE.Color('#FF2A18'), done: new THREE.Color('#FFC848'), idle: new THREE.Color('#6A5A48') };
function wire(t, wires, drive, stir) {
  const sessions = (drive.sessions ?? []).slice(0, wires.hung.length);
  const listed = sessions.map((entry) => entry.name).join('|');
  if (listed !== wires.listed) {
    wires.listed = listed;
    label(wires, sessions);
  }
  wires.hung.forEach((cable, i) => {
    const session = sessions[i];
    const random = !sessions.length && i === 2;
    const crack = Math.max(0, Math.sin(t * 13.7 + i * 2.9) * Math.sin(t * 2.3 + 1.1 + i) * Math.sin(t * 0.71 + i * 0.5) - 0.55 + 0.4 * stir) * 2.4;
    let glowing = 0;
    let sparking = random ? crack : 0;
    let color = LIGHT.idle;
    if (session?.status === 'working') {
      color = LIGHT.working;
      glowing = 0.6 + 0.4 * Math.sin(t * 3.1 + i);
      sparking = Math.max(0.15, crack + 0.25);
    } else if (session?.status === 'blocked') {
      color = LIGHT.blocked;
      glowing = 0.15 + 0.85 * toll(t);
    } else if (session?.status === 'done') {
      color = LIGHT.done;
      glowing = 0.7;
    } else if (session) {
      glowing = 0.25;
    }
    cable.tip.material.emissive.copy(color).multiplyScalar(glowing);
    cable.lamp.material.color.copy(color);
    cable.lamp.material.opacity = glowing * 0.9;
    cable.sparks.material.opacity = Math.min(1, sparking);
    cable.crackle.material.opacity = Math.min(1, sparking * 1.5);
    cable.sparks.scale.setScalar(0.5 + 0.4 * Math.sin(t * 31 + i));
  });
}

///////////////
// Round the walls
///////////////

// The wall, its lamps, ribs, pipes and brackets, the bundle of cables round the top of it, the
// floor plates, and the shafts of light from above.
function shell(room, mats, pile, look) {
  const sheeted = new THREE.Mesh(new THREE.CylinderGeometry(ROOM, ROOM, TALL, 96, 1, true), look.wall);
  sheeted.userData.shaded = true;                   // its shade is drawn in its light, softer than the room's (worn.js shadeRoom)
  sheeted.position.y = (CEIL + UNDER) / 2;
  room.add(sheeted);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ROOM, 96).rotateX(-Math.PI / 2), look.floor);
  floor.position.y = UNDER;
  room.add(floor);
  blur(floor);
  // What stands on the wall takes its lamps' light by the place it stands in: round and up.
  const onWall = [];
  const fix = (geometry, a) => {
    const piece = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = piece.attributes.position;
    const uv = piece.attributes.uv;
    for (let i = 0; i < p.count; i += 1) {
      const turn = Math.atan2(p.getX(i), p.getZ(i)) - a;
      uv.setXY(i, (a + Math.atan2(Math.sin(turn), Math.cos(turn))) / TAU, (p.getY(i) - UNDER) / TALL);
    }
    onWall.push(piece);
  };
  const place = (geometry, a, r, y) => fix(geometry.rotateY(a).translate(...polar(a, r, y)), a);
  for (let k = 0; k < PANELS; k += 1) {
    const a = (k / PANELS) * TAU;
    place(bevelled(0.15, TALL, 0.05, 0.014), a, ROOM - 0.012, (CEIL + UNDER) / 2);
    for (const y of [0.34, 0.9, 1.2, 1.5, 1.86]) for (const side of [-1, 1]) place(new THREE.SphereGeometry(0.014, 7, 2, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2), a + (side * 0.05) / ROOM, ROOM - 0.035, UNDER + y);
  }
  for (const [y, tall] of [[UNDER + 1.63, 0.1], [UNDER + 0.05, 0.1]]) {
    for (let k = 0; k < 96; k += 1) {
      const a = ((k + 0.5) / 96) * TAU;
      place(faces(new THREE.BoxGeometry((TAU * ROOM) / 96, tall, 0.03), [2, 3, 5]), a, ROOM - 0.012, y);
    }
  }
  merge(room, onWall, look.onWall).userData.shaded = true;
  // The lamps: round domes of amber glass in heavy bronze rims.
  const glass = [];
  for (let k = 0; k < PANELS; k += 1) {
    const a = ((k + 0.5) / PANELS) * TAU;
    const dome = new THREE.SphereGeometry(0.25, 20, 6, 0, TAU, 0, 0.86).rotateX(-Math.PI / 2).translate(0, 0, 0.163).scale(1, 1, 0.85);
    const p = dome.attributes.position;
    for (let i = 0; i < p.count; i += 1) dome.attributes.uv.setXY(i, 0.5 + p.getX(i) / 0.4, 0.5 + p.getY(i) / 0.4);
    glass.push(dome.rotateY(a).translate(...polar(a, ROOM - 0.015, LAMP)).toNonIndexed());
    pile.put(look.rim, new THREE.TorusGeometry(0.21, 0.029, 7, 26), polar(a, ROOM - 0.022, LAMP), [0, a, 0]);
  }
  merge(room, glass, look.lamp);
  // The bundle of black cables round the wall over the lamps: eleven laid up together round a dark core,
  // each wandering a little in it, and a few strays wound about them; strapped.
  pile.put(look.dark, new THREE.TorusGeometry(ROOM - 0.17, 0.05, 6, 96).rotateX(Math.PI / 2), [0, BUNDLE, 0]);
  const lay = (material, thick, out, turns, from, wander, segs, sides) => {
    const points = [];
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * TAU;
      const b = from + turns * a + wander * Math.sin(a * 9 + from * 3) + 0.4 * wander * Math.sin(a * 23 + from * 5);
      const lift = out + 0.007 * Math.sin(a * 17 + from * 7);
      points.push(polar(a, ROOM - 0.17 + lift * Math.cos(b), BUNDLE + lift * Math.sin(b)));
    }
    pile.cable(material, points, thick, Math.round(segs * 1.1), sides);
  };
  for (let k = 0; k < 11; k += 1) lay(k % 4 === 3 ? look.blackCord : look.cord, 0.02 + 0.006 * jit(k, 26), 0.06, 9, (k / 11) * TAU, 0.4, 170, 5);
  for (let k = 0; k < 3; k += 1) lay(k === 2 ? look.flexOchre : look.blackCord, 0.011 + 0.003 * k, 0.092, k % 2 ? 11 : -8, k * 1.6 + 2.4, 0.7, 120, 4);
  const strap = new THREE.CylinderGeometry(0.108, 0.108, 0.05, 16, 1, true).rotateZ(Math.PI / 2);
  for (let k = 0; k < 36; k += 1) {
    const a = ((k + 0.3) / 36) * TAU;
    pile.put(mats.iron, strap, polar(a, ROOM - 0.17, BUNDLE), [0, a, 0]);
    pile.put(mats.iron, bevelled(0.045, 0.06, 0.1, 0.006), polar(a, ROOM - 0.08, BUNDLE + 0.07), [0, a, 0]);
  }
  // A red pipe with its paint worn, and a dark one over it, in brackets, with bolted couplings; and
  // a valve wheel here and there.
  const pipe = (r, thick, y, material, along) => {
    const hoop = new THREE.TorusGeometry(r, thick, 12, 120).rotateX(Math.PI / 2);
    const at = hoop.attributes.uv;
    for (let i = 0; i < at.count; i += 1) at.setX(i, at.getX(i) * along);
    pile.put(material, hoop, [0, y, 0]);
  };
  pipe(ROOM - 0.16, 0.075, UNDER + 0.45, look.redPipe, 36);
  pipe(ROOM - 0.14, 0.045, UNDER + 0.66, look.darkPipe, 36);
  for (let k = 0; k < 30; k += 1) {
    const a = (k / 30) * TAU;
    pile.put(mats.iron, bevelled(0.05, 0.4, 0.05, 0.008), polar(a, ROOM - 0.045, UNDER + 0.56), [0, a, 0]);
    for (const [y, r, out] of [[0.45, 0.082, 0.16], [0.66, 0.052, 0.14]]) pile.put(mats.iron, new THREE.CylinderGeometry(r, r, 0.04, 14, 1, true).rotateZ(Math.PI / 2), polar(a, ROOM - out, UNDER + y), [0, a, 0]);
    if (k % 3 !== 1) continue;
    const b = a + 0.1;
    for (const off of [-0.004, 0.004]) pile.put(look.redPipe, new THREE.CylinderGeometry(0.105, 0.105, 0.022, 16).rotateZ(Math.PI / 2), polar(b + off, ROOM - 0.16, UNDER + 0.45), [0, b, 0]);
    pile.put(mats.iron, new THREE.CylinderGeometry(0.066, 0.066, 0.07, 14).rotateZ(Math.PI / 2), polar(b + 0.05, ROOM - 0.14, UNDER + 0.66), [0, b + 0.05, 0]);
  }
  for (const a of [0.95, 3.4, 5.1]) {
    const at = polar(a, ROOM - 0.36, UNDER + 0.45);
    pile.put(look.red, new THREE.TorusGeometry(0.13, 0.016, 8, 30), at, [0, a, 0]);
    for (const turn of [0.6, 1.65, 2.7]) pile.put(look.red, bevelled(0.25, 0.018, 0.012, 0.004), at, [0, a, turn]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.024, 10, 7), at);
    pile.put(mats.iron, new THREE.CylinderGeometry(0.025, 0.035, 0.2, 12).rotateX(Math.PI / 2), polar(a, ROOM - 0.25, UNDER + 0.45), [0, a, 0]);
  }
  // Shafts of light falling through the grating from the room above.
  const beam = basic('#FFC27A', { opacity: 0.05, additive: true, side: THREE.DoubleSide, fog: false });
  beam.map = canvasTex(32, 128, drawShaft);
  const shafts = [];
  for (let k = 0; k < 11; k += 1) {
    const a = (k / 11) * TAU + jit(k, 7) * 0.4;
    if (Math.abs(a - STAIR) < 0.4) continue;
    const r = 3.4 + jit(k, 8) * 2.4;
    const w = 0.5 + jit(k, 9) * 0.5;
    const h = 2.0 + jit(k, 10) * 0.7;
    const plane = new THREE.PlaneGeometry(w, h);
    for (const t of [0, Math.PI / 2]) shafts.push(plane.clone().rotateY(t + a).translate(...polar(a, r, CEIL - h / 2)).toNonIndexed());
  }
  merge(room, shafts, beam);
}

///////////////
// The Doctor's corner
///////////////

// The workbench: a scarred top on iron legs, a pegboard of tools, a shelf of jars, a vice, an
// anglepoise lamp, the console's blueprint, a gutted panel, the timey-wimey detector, 3-D glasses,
// a mug of tea gone cold and a banana. Returns the lamp and the detector, which can be worked.
function workbench(room, mats, pile, look) {
  const a = KEEP.workbench.facing - Math.PI;
  const frame = spot(a, 5.75);
  pile.at(frame);
  const wood = look.wood;
  for (const [z, w] of [[-0.268, 0.262], [0, 0.262], [0.268, 0.262]]) pile.put(wood, bevelled(2.4, 0.07, w, 0.008), [0, 0.885, z]);
  for (const sx of [-1.1, 1.1]) for (const sz of [-0.33, 0.33]) pile.put(mats.iron, bevelled(0.06, 0.85, 0.06, 0.007), [sx, 0.425, sz]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.25, 0.03, 0.7), [0, 0.22, 0]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.25, 0.06, 0.04), [0, 0.82, 0.38]);
  crateOf(pile, mats, look, within(frame, [-0.6, 0.235, -0.02], [0, 0.1, 0]), 0.36, 4);
  pile.at(frame);
  pile.put(look.slate, bevelled(0.42, 0.2, 0.36, 0.016), [0.55, 0.34, 0.05], [0, -0.15, 0]);
  pile.put(look.slate, bevelled(0.436, 0.03, 0.376, 0.01), [0.55, 0.43, 0.05], [0, -0.15, 0]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.05, 0.007, 7, 14, Math.PI), [0.55, 0.445, 0.05], [0, -0.15, 0]);
  for (let k = 0; k < 4; k += 1) pile.put(mats.copper, new THREE.TorusGeometry(0.14 - 0.004 * k, 0.016, 8, 30).rotateX(Math.PI / 2), [0.05, 0.25 + k * 0.03, 0.1]);
  // The pegboard, the tools hung on it, and the shelf above.
  pile.put(look.peg, new THREE.PlaneGeometry(2.4, 1.3), [0, 1.62, -0.4]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.5, 0.05, 0.05), [0, 0.96, -0.4]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.5, 0.05, 0.05), [0, 2.29, -0.4]);
  pile.put(wood, new THREE.BoxGeometry(2.4, 0.04, 0.3), [0, 2.32, -0.27]);
  const peg = (x, y) => [-1.2 + x * 2.4, 2.27 - y * 1.3, -0.37];
  spanner(pile, mats.steel, peg(0.085, 0.13), 0.58);
  // The hammer: an ash handle, a steel head with its claw.
  const [hx, hy, hz] = peg(0.15, 0.14);
  pile.put(wood, turned([[0.012, -0.62], [0.019, -0.6], [0.019, -0.42], [0.013, -0.2], [0.012, 0.02]], 10), [hx, hy, hz + 0.01], [0, 0, 0], [1, 1, 0.75]);
  pile.put(mats.steel, new THREE.CylinderGeometry(0.02, 0.02, 0.1, 12).rotateZ(Math.PI / 2), [hx + 0.045, hy, hz + 0.01]);
  pile.put(mats.steel, new THREE.CylinderGeometry(0.027, 0.027, 0.025, 14).rotateZ(Math.PI / 2), [hx + 0.1, hy, hz + 0.01]);
  pile.put(mats.steel, plateOf([[0, 0.02], [-0.05, 0.022], [-0.11, -0.01], [-0.115, -0.018], [-0.05, 0], [0, -0.02]], 0.03), [hx, hy, hz + 0.01]);
  // A flat red tin of fuses on its hook.
  const tin = peg(0.26, 0.2);
  pile.put(look.red, bevelled(0.26, 0.16, 0.05, 0.012), tin);
  pile.put(look.red, bevelled(0.268, 0.05, 0.056, 0.01), [tin[0], tin[1] + 0.056, tin[2]]);
  pile.put(look.paper, new THREE.PlaneGeometry(0.15, 0.07), [tin[0], tin[1] - 0.025, tin[2] + 0.0265]);
  pile.put(mats.brass, bevelled(0.03, 0.022, 0.008, 0.003), [tin[0], tin[1] + 0.03, tin[2] + 0.03]);
  // Each on a hook of its own; and in what was bare board, pliers, goggles, a coil of flex and a hacksaw.
  const hook = ([x, y]) => pile.put(mats.brass, new THREE.TorusGeometry(0.013, 0.003, 4, 8, Math.PI * 1.3).rotateY(Math.PI / 2), [x, y + 0.004, -0.378], [2.5, 0, 0]);
  for (const at of [peg(0.085, 0.13), peg(0.15, 0.125), peg(0.22, 0.13), peg(0.3, 0.13), peg(0.6425, 0.115), peg(0.7025, 0.115), peg(0.7625, 0.115), peg(0.8225, 0.115)]) hook(at);
  { const [x, y, z] = peg(0.385, 0.3);
    for (const s of [-1, 1]) { pile.put(look.red, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.0], [0.034, -0.05], [0.036, -0.12], [0.022, -0.19]].map(([u, v]) => new THREE.Vector3(x + s * u, y + v, z + s * 0.004))), 9, 0.0095, 6), [0, 0, 0]); pile.put(mats.steel, plateOf([[0.002 * s, 0.07], [s * 0.016, 0.055], [s * 0.021, 0.01], [s * 0.012, -0.012], [0, -0.012]], 0.012), [x, y + 0.01, z + s * 0.004]); }
    pile.put(mats.brass, new THREE.CylinderGeometry(0.0085, 0.0085, 0.026, 9).rotateX(Math.PI / 2), [x, y + 0.004, z]); hook([x, y + 0.085]); }
  { const [x, y, z] = peg(0.385, 0.62); for (let k = 0; k < 4; k += 1) pile.put([look.redPipe, look.ochre][k % 2], new THREE.TorusGeometry(0.085 - 0.006 * (k % 3), 0.0085, 5, 22), [x + 0.004 * k, y - 0.005 * k, z - 0.012 + 0.012 * k], [0, 0.05 * k, k]); pile.put(look.slate, bevelled(0.03, 0.045, 0.05, 0.006), [x, y + 0.083, z + 0.008]); hook([x, y + 0.1]); }
  { const [x, y, z] = peg(0.56, 0.2); for (const s of [-1, 1]) { pile.put(mats.brass, turned([[0.03, 0], [0.036, 0.006], [0.034, 0.03], [0.027, 0.032]], 14).rotateX(Math.PI / 2), [x + s * 0.041, y - 0.05, z - 0.02]); pile.put(look.greenGlass, new THREE.CircleGeometry(0.029, 14), [x + s * 0.041, y - 0.05, z + 0.006]); pile.put(look.leather, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.076, -0.05], [0.07, 0.01], [0.03, 0.055], [0, 0.066]].map(([u, v]) => new THREE.Vector3(x + s * u, y + v, z - 0.01))), 8, 0.0065, 5), [0, 0, 0]); } hook([x, y + 0.062]); }
  { const [x, y, z] = peg(0.735, 0.79); pile.put(mats.steel, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.19, -0.07], [-0.19, 0.02], [-0.17, 0.042], [0.13, 0.042], [0.15, 0.02], [0.15, -0.07]].map(([u, v]) => new THREE.Vector3(x + u, y + v, z)), false, 'catmullrom', 0.1), 22, 0.0065, 6), [0, 0, 0]); pile.put(mats.steel, new THREE.BoxGeometry(0.345, 0.013, 0.002), [x - 0.02, y - 0.07, z]); pile.put(wood, plateOf([[0, 0.02], [0.045, 0.03], [0.055, -0.02], [0.075, -0.11], [0.03, -0.115], [0.01, -0.05]], 0.026, 0.005), [x + 0.145, y - 0.03, z]); hook([x - 0.05, y + 0.052]); hook([x + 0.06, y + 0.052]); }
  for (const [i, long] of [0.78, 0.68, 0.57, 0.47].entries()) driver(pile, mats, i % 2 ? look.ochre : look.red, peg(0.6425 + i * 0.06, 0.12), long * 0.88);
  for (const [i, x] of [-1.05, -0.88, -0.7, 0.7, 0.88, 1.05].entries()) jar(pile, mats, look, [x, 2.34, -0.27], 0.13 + jit(i, 11) * 0.07, 0.05 + 0.012 * jit(i, 12), [look.amberGlass, look.greenGlass, look.smokeGlass][i % 3]);
  pile.put(look.wood, bevelled(0.4, 0.2, 0.24, 0.008), [-0.12, 2.445, -0.28]);
  pile.put(mats.brass, bevelled(0.05, 0.035, 0.01, 0.003), [-0.12, 2.47, -0.155]);
  pile.put(look.slate, bevelled(0.3, 0.15, 0.22, 0.012), [0.32, 2.42, -0.28]);
  for (let k = 0; k < 5; k += 1) pile.put(mats.iron, new THREE.BoxGeometry(0.03, 0.09, 0.006), [0.22 + k * 0.05, 2.42, -0.168]);
  // The vice: its bed, a fixed jaw and a sliding one, the screw through them and its bar.
  pile.put(look.slate, bevelled(0.15, 0.035, 0.2, 0.01), [0.98, 0.937, 0.22]);
  pile.put(look.slate, bevelled(0.09, 0.07, 0.16, 0.016), [0.98, 0.985, 0.2]);
  pile.put(look.slate, bevelled(0.17, 0.1, 0.055, 0.014), [0.98, 1.055, 0.17]);
  pile.put(look.slate, bevelled(0.17, 0.12, 0.05, 0.014), [0.98, 1.045, 0.3]);
  for (const z of [0.2, 0.272]) pile.put(mats.steel, bevelled(0.17, 0.032, 0.008, 0.002), [0.98, 1.09, z]);
  pile.put(mats.steel, new THREE.CylinderGeometry(0.015, 0.015, 0.2, 12).rotateX(Math.PI / 2), [0.98, 1.0, 0.38]);
  pile.put(mats.steel, new THREE.SphereGeometry(0.024, 12, 8), [0.98, 1.0, 0.46]);
  pile.put(mats.steel, new THREE.CylinderGeometry(0.007, 0.007, 0.22, 8).rotateZ(Math.PI / 2 - 0.35), [0.98, 1.0, 0.46]);
  for (const x of [-1, 1]) pile.put(mats.steel, new THREE.SphereGeometry(0.012, 8, 6), [0.98 + x * 0.103, 1.0 + x * 0.038, 0.46]);
  // The blueprint, its corners held down; the gutted panel; the soldering iron on its stand; the
  // glasses, the mug, the banana, and the small litter of a job half done.
  pile.put(look.print, new THREE.PlaneGeometry(0.8, 0.52).rotateX(-Math.PI / 2), [-0.2, 0.922, 0.05], [0, 0.12, 0]);
  pile.put(mats.brass, turned([[0.03, 0], [0.032, 0.006], [0.028, 0.03], [0.012, 0.034], [0.012, 0.046], [0.016, 0.052], [0, 0.056]], 16), [-0.53, 0.922, -0.13]);
  pile.put(mats.bronze, bevelled(0.62, 0.04, 0.38, 0.008), [0.32, 0.96, -0.14], [0.5, -0.2, 0]);
  pile.put(look.panelFace, new THREE.PlaneGeometry(0.56, 0.32).rotateX(-Math.PI / 2), [0.32, 0.983, -0.135], [0.5, -0.2, 0]);
  for (let k = 0; k < 5; k += 1) pile.cable(kinds(look)[k % 4], [[0.1 + k * 0.09, 0.95, -0.02], [0.09 + k * 0.1, 0.932, 0.1 + 0.02 * (k % 2)], [0.0 + k * 0.13, 0.925, 0.22 + 0.05 * jit(k, 31)]], 0.0055, 12, 6);
  pile.put(mats.iron, turned([[0.065, 0], [0.066, 0.008], [0.05, 0.02], [0.02, 0.028], [0.012, 0.05], [0, 0.052]], 18), [-0.95, 0.92, 0.28]);
  pile.bar(mats.steel, [-0.95, 0.95, 0.28], [-0.82, 1.08, 0.2], 0.0055, 8);
  pile.put(look.ochre, turned([[0.006, 0], [0.014, 0.01], [0.017, 0.06], [0.014, 0.12], [0.004, 0.14]], 12), [-0.835, 1.066, 0.205], [0, 0, -0.85]);
  for (let k = 0; k < 9; k += 1) pile.put(k % 2 ? mats.brass : mats.steel, new THREE.CylinderGeometry(0.008, 0.008, 0.006, 6), [0.46 + 0.26 * jit(k, 33), 0.924, 0.28 + 0.08 * jit(k, 34)]);
  pile.put(mats.copper, new THREE.TorusGeometry(0.03, 0.012, 7, 18).rotateX(Math.PI / 2), [-0.7, 0.932, 0.29]);
  const lenses = [[-0.42, 0.25, look.red3d], [-0.32, 0.25, look.cyan3d]];
  pile.put(look.paper, new THREE.BoxGeometry(0.24, 0.012, 0.003), [-0.37, 0.93, 0.21]);
  for (const [x, z, material] of lenses) {
    pile.put(material, new THREE.BoxGeometry(0.075, 0.002, 0.045), [x, 0.927, z]);
    for (const [dx, dz, w, d] of [[0, -0.026, 0.09, 0.008], [0, 0.026, 0.09, 0.008], [-0.041, 0, 0.008, 0.052], [0.041, 0, 0.008, 0.052]]) pile.put(look.paper, new THREE.BoxGeometry(w, 0.003, d), [x + dx, 0.9275, z + dz]);
  }
  for (const [x, turn] of [[-0.49, -0.2], [-0.25, 0.2]]) pile.put(look.paper, new THREE.BoxGeometry(0.008, 0.004, 0.16), [x, 0.927, 0.29], [0, turn, 0]);
  pile.put(look.cream, turned([[0, 0], [0.036, 0], [0.041, 0.006], [0.044, 0.05], [0.045, 0.1], [0.041, 0.1], [0.04, 0.085]], 24), [0.68, 0.921, 0.2]);
  pile.put(look.cream, new THREE.TorusGeometry(0.03, 0.0065, 8, 18, Math.PI * 1.1).rotateZ(-Math.PI * 0.55), [0.72, 0.972, 0.2]);
  pile.put(look.tea, new THREE.CircleGeometry(0.041, 20).rotateX(-Math.PI / 2), [0.68, 1.008, 0.2]);
  const banana = new THREE.CatmullRomCurve3([[-0.72, 0.965, 0.08], [-0.64, 0.948, 0.0], [-0.54, 0.948, -0.03], [-0.44, 0.962, -0.02]].map((p) => new THREE.Vector3(...p)));
  const peel = new THREE.TubeGeometry(banana, 16, 0.02, 7, false);
  const skin = peel.attributes.position;
  for (let i = 0; i < skin.count; i += 1) {         // drawn in at both ends
    const u = Math.floor(i / 8) / 16;
    const pinch = 0.25 + 0.75 * Math.min(1, Math.sin(u * Math.PI) * 2.2);
    const middle = banana.getPointAt(u);
    skin.setXYZ(i, middle.x + (skin.getX(i) - middle.x) * pinch, middle.y + (skin.getY(i) - middle.y) * pinch, middle.z + (skin.getZ(i) - middle.z) * pinch);
  }
  pile.put(look.banana, peel, [0, 0, 0]);
  pile.put(look.wood, new THREE.CylinderGeometry(0.007, 0.005, 0.03, 7), [-0.725, 0.972, 0.092], [0.6, 0, 0.6]);
  // A stool for whoever works here: a dished seat on three legs and a ring for the feet.
  pile.put(look.wood, turned([[0, 0.64], [0.17, 0.64], [0.2, 0.655], [0.205, 0.675], [0.19, 0.688], [0.1, 0.68], [0, 0.677]], 26), [0.25, 0, 0.85]);
  for (let k = 0; k < 3; k += 1) {
    const b = (k / 3) * TAU;
    pile.bar(mats.iron, [0.25 + 0.12 * Math.sin(b), 0.645, 0.85 + 0.12 * Math.cos(b)], [0.25 + 0.22 * Math.sin(b), 0, 0.85 + 0.22 * Math.cos(b)], 0.014, 9);
  }
  pile.put(mats.iron, new THREE.TorusGeometry(0.186, 0.009, 7, 30).rotateX(Math.PI / 2), [0.25, 0.22, 0.85]);
  pile.at(null);
  // The anglepoise lamp, which can be switched off and on: its arm nods as it goes.
  const lamp = new THREE.Group();
  lamp.name = 'tardis-under-lamp';
  lamp.applyMatrix4(frame);
  room.add(lamp);
  const foot = new THREE.Group();
  foot.position.set(-0.95, 0.92, -0.2);
  lamp.add(foot);
  const parts = stack(foot);
  parts.put(mats.iron, turned([[0.1, 0], [0.102, 0.008], [0.09, 0.024], [0.03, 0.034], [0.022, 0.05], [0, 0.052]], 26), [0, 0, 0]);
  for (const x of [-0.012, 0.012]) parts.bar(look.slate, [x, 0.03, 0], [0.12 + x, 0.5, 0.15], 0.006, 8);
  parts.bar(mats.steel, [0.02, 0.09, 0.02], [0.09, 0.36, 0.11], 0.011, 9);
  parts.done();
  const head = new THREE.Group();
  head.position.set(0.12, 0.5, 0.15);
  foot.add(head);
  const arm = stack(head);
  for (const y of [-0.01, 0.01]) arm.bar(look.slate, [0, y, 0], [0.4, 0.05 + y, 0.29], 0.006, 8);
  arm.put(look.slate, turned([[0.112, -0.08], [0.108, -0.074], [0.085, -0.02], [0.05, 0.03], [0.036, 0.05], [0.034, 0.085], [0, 0.09]], 26), [0.42, -0.03, 0.3], [0, 0, 0.45]);
  arm.put(look.shadeIn, new THREE.CylinderGeometry(0.036, 0.106, 0.12, 26, 1, true), [0.417, -0.042, 0.3], [0, 0, 0.45]);
  arm.put(mats.brass, new THREE.SphereGeometry(0.02, 12, 8), [0, 0, 0]);
  arm.done();
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.098, 26).rotateX(Math.PI / 2), look.bulb.clone());
  bulb.position.set(0.455, -0.1, 0.3);
  bulb.rotation.z = 0.45;
  head.add(bulb);
  const shine = glow(head, '#FFE2B0', 0.8, 0.45, -0.14, 0.3, 0.8);
  const light = new THREE.PointLight('#FFE0B0', 2.4, 7, 1);
  light.position.set(0.45, -0.35, 0.3);
  head.add(light);
  // The timey-wimey detector: a box with a dial, an egg timer on top and an aerial with a bulb.
  const detector = new THREE.Group();
  detector.name = 'tardis-under-detector';
  detector.applyMatrix4(frame);
  room.add(detector);
  const body = new THREE.Group();
  body.position.set(0.45, 0.92, 0.18);
  body.rotation.y = -0.25;
  detector.add(body);
  const kit = stack(body);
  kit.put(look.wood, bevelled(0.3, 0.2, 0.2, 0.01), [0, 0.1, 0]);
  kit.put(mats.brass, bevelled(0.32, 0.02, 0.22, 0.006), [0, 0.21, 0]);
  kit.put(mats.brass, bevelled(0.31, 0.014, 0.21, 0.004), [0, 0.012, 0]);
  kit.put(look.cream, new THREE.CircleGeometry(0.06, 28), [-0.06, 0.1, 0.101]);
  kit.put(mats.brass, new THREE.TorusGeometry(0.062, 0.008, 8, 28), [-0.06, 0.1, 0.102]);
  kit.put(look.red, new THREE.CylinderGeometry(0.015, 0.018, 0.02, 16).rotateX(Math.PI / 2), [0.07, 0.13, 0.11]);
  kit.put(look.slate, new THREE.CylinderGeometry(0.015, 0.018, 0.02, 16).rotateX(Math.PI / 2), [0.07, 0.07, 0.11]);
  kit.bar(mats.steel, [0.1, 0.22, -0.05], [0.13, 0.62, -0.08], 0.005, 8);
  for (const y of [0.34, 0.46]) kit.put(mats.copper, new THREE.TorusGeometry(0.02, 0.004, 6, 14).rotateX(Math.PI / 2), [0.1 + (y - 0.22) * 0.075, y, -0.05 - (y - 0.22) * 0.075]);
  kit.done();
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.004), look.red);
  needle.geometry.translate(0, 0.022, 0);
  needle.position.set(-0.06, 0.1, 0.106);
  body.add(needle);
  const timer = new THREE.Group();
  timer.position.set(-0.04, 0.32, 0);
  body.add(timer);
  const glassBits = stack(timer);
  glassBits.put(look.glassClear, new THREE.CylinderGeometry(0.035, 0.004, 0.08, 18, 1, true), [0, 0.04, 0]);
  glassBits.put(look.glassClear, new THREE.CylinderGeometry(0.004, 0.035, 0.08, 18, 1, true), [0, -0.04, 0]);
  glassBits.put(look.sand, new THREE.CylinderGeometry(0.0, 0.03, 0.035, 16), [0, -0.062, 0]);
  glassBits.put(mats.brass, new THREE.CylinderGeometry(0.043, 0.045, 0.012, 20), [0, 0.086, 0]);
  glassBits.put(mats.brass, new THREE.CylinderGeometry(0.043, 0.045, 0.012, 20), [0, -0.086, 0]);
  glassBits.done();
  const tipBulb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), look.dimBulb.clone());
  tipBulb.position.set(0.13, 0.64, -0.08);
  body.add(tipBulb);
  const ding = glow(body, '#FFE8A0', 0.5, 0.13, 0.64, -0.08, 0);
  return { lamp: { head, light, bulb, shine, full: light.intensity }, detector: { body, needle, timer, tipBulb, ding } };
}

const kinds = (look) => [look.rubber, look.flexRed, look.flexOchre, look.flexSlate];

// The tool chest: red, on castors, five drawers with long pulls (one of them slides out), its edges
// rubbed to steel, an open toolbox on top with its tray, a spare mallet leant against it, and
// spanners on a board on the wall in order of size.
function toolChest(room, mats, pile, look) {
  const a = KEEP.tools.facing - Math.PI;
  const frame = spot(a, 6.0);
  const front = (heap, y) => {
    heap.put(look.chest, bevelled(0.73, 0.168, 0.022, 0.006), [0, y, 0.26]);
    heap.put(mats.steel, bevelled(0.62, 0.016, 0.022, 0.005), [0, y + 0.056, 0.281]);
    heap.put(mats.steel, bevelled(0.62, 0.02, 0.005, 0.002), [0, y + 0.048, 0.2925]);
    heap.put(look.paper, new THREE.PlaneGeometry(0.09, 0.03), [-0.27, y - 0.02, 0.2715]);
    for (const [dy, dx] of [[0.018, 0], [-0.018, 0], [0, 0.048], [0, -0.048]]) heap.put(mats.steel, new THREE.BoxGeometry(dy ? 0.1 : 0.004, dy ? 0.004 : 0.04, 0.004), [-0.27 + dx, y - 0.02 + dy, 0.272]);
  };
  pile.at(frame);
  // The case: its sides, back, top and foot, the fronts of its drawers let in between.
  for (const sx of [-1, 1]) pile.put(look.chest, bevelled(0.03, 1.0, 0.52, 0.008), [sx * 0.385, 0.6, 0]);
  pile.put(look.chest, bevelled(0.8, 0.03, 0.52, 0.008), [0, 1.09, 0]);
  pile.put(look.chest, bevelled(0.8, 0.05, 0.52, 0.008), [0, 0.12, 0]);
  pile.put(look.chest, new THREE.BoxGeometry(0.76, 0.96, 0.02), [0, 0.6, -0.24]);
  pile.put(look.dark, new THREE.PlaneGeometry(0.76, 0.96), [0, 0.6, 0.2]);
  for (const sx of [-1, 1]) for (const y of [0.13, 1.08]) pile.put(mats.steel, bevelled(0.05, 0.05, 0.05, 0.012), [sx * 0.385, y, 0.24]);
  pile.put(mats.steel, new THREE.CylinderGeometry(0.011, 0.011, 0.42, 9).rotateX(Math.PI / 2), [0.43, 0.9, 0]);
  for (const z of [-0.2, 0.2]) pile.put(mats.steel, new THREE.CylinderGeometry(0.009, 0.009, 0.04, 8).rotateZ(Math.PI / 2), [0.415, 0.9, z]);
  for (const sx of [-0.34, 0.34]) for (const sz of [-0.2, 0.2]) {
    pile.put(look.rubber, new THREE.CylinderGeometry(0.046, 0.046, 0.034, 16).rotateZ(Math.PI / 2), [sx, 0.046, sz]);
    pile.put(mats.steel, new THREE.CylinderGeometry(0.022, 0.022, 0.038, 12).rotateZ(Math.PI / 2), [sx, 0.046, sz]);
    pile.put(mats.steel, bevelled(0.05, 0.012, 0.06, 0.003), [sx, 0.093, sz]);
  }
  for (let k = 0; k < 5; k += 1) if (k !== 1) front(pile, 1.0 - k * 0.19);
  // The toolbox: a steel tray with its lid thrown back, a handle on the lid, and what is in it.
  const turnIn = 0.1;
  const box = within(frame, [0.02, 1.105, 0], [0, turnIn, 0]);
  pile.at(box);
  for (const [w, h, d, x, y, z] of [[0.62, 0.16, 0.012, 0, 0.08, 0.15], [0.62, 0.16, 0.012, 0, 0.08, -0.15], [0.012, 0.16, 0.3, 0.305, 0.08, 0], [0.012, 0.16, 0.3, -0.305, 0.08, 0]]) pile.put(look.slate, bevelled(w, h, d, 0.004), [x, y, z]);
  pile.put(look.dark, new THREE.PlaneGeometry(0.6, 0.29).rotateX(-Math.PI / 2), [0, 0.06, 0]);
  pile.put(mats.steel, bevelled(0.64, 0.01, 0.02, 0.003), [0, 0.16, 0.152]);
  for (const x of [-0.2, 0.2]) pile.put(mats.brass, bevelled(0.035, 0.05, 0.014, 0.004), [x, 0.13, 0.16]);
  pile.put(look.slate, bevelled(0.62, 0.016, 0.3, 0.006), [0, 0.29, -0.225], [-1.15, 0, 0]);
  pile.bar(look.wood, [-0.29, 0.21, -0.04], [0.29, 0.21, -0.04], 0.012, 10);
  for (const x of [-0.29, 0.29]) pile.put(mats.steel, bevelled(0.008, 0.1, 0.03, 0.002), [x, 0.17, -0.04]);
  driver(pile, mats, look.ochre, [0.17, 0.27, 0.05], 0.3);
  pile.at(within(box, [-0.1, 0.24, 0.06], [0, 0, 0.3]));
  spanner(pile, mats.steel, [0, 0, 0], 0.2);
  pile.at(within(box, [0.02, 0.2, 0.07], [0, 0.3, -0.35]));
  spanner(pile, mats.steel, [0, 0, 0], 0.16);
  pile.at(box);
  for (let k = 0; k < 6; k += 1) pile.put(k % 2 ? mats.steel : mats.brass, new THREE.CylinderGeometry(0.014 + 0.004 * k, 0.014 + 0.004 * k, 0.05, 12), [-0.24 + k * 0.05, 0.12, 0.0], [0.4 * jit(k, 41), 0, 0.5 * jit(k, 42)]);
  // The mallet.
  pile.at(frame);
  pile.put(look.wood, turned([[0.016, 0], [0.024, 0.02], [0.022, 0.2], [0.016, 0.5], [0.018, 0.85]], 12), [0.45, 0.0, 0.12], [0, 0, -0.25]);
  pile.put(look.wood, turned([[0, 0], [0.066, 0], [0.07, 0.012], [0.074, 0.12], [0.07, 0.228], [0.066, 0.24], [0, 0.24]], 20).translate(0, -0.12, 0).rotateZ(Math.PI / 2), [0.655, 0.8, 0.12], [0, 0, -0.25]);
  for (const x of [-0.09, 0.09]) pile.put(mats.iron, new THREE.CylinderGeometry(0.0755, 0.0755, 0.014, 20, 1, true).rotateZ(Math.PI / 2), [0.655 + x * 0.97, 0.8 - x * 0.247, 0.12], [0, 0, -0.25]);
  // The board of spanners: planks in a frame, a hook and an outline of light wood for each.
  for (let k = 0; k < 4; k += 1) pile.put(look.wood, bevelled(1.4, 0.218, 0.03, 0.006), [-0.25, 1.418 + k * 0.222, -0.55]);
  for (const x of [-0.93, 0.43]) pile.put(look.wood, bevelled(0.05, 0.92, 0.05, 0.008), [x, 1.75, -0.545]);
  for (let k = 0; k < 9; k += 1) {
    const h = 0.17 + k * 0.034;
    const x = -0.83 + k * 0.142;
    spanner(pile, mats.steel, [x, 2.02, -0.513], h, [0, 0, 0.03 * (jit(k, 43) - 0.5)]);
    pile.put(mats.brass, new THREE.CylinderGeometry(0.004, 0.004, 0.05, 7).rotateX(Math.PI / 2), [x, 2.028, -0.515]);
  }
  pile.at(null);
  const drawer = new THREE.Group();
  drawer.name = 'tardis-under-drawer';
  drawer.applyMatrix4(frame);
  room.add(drawer);
  const slide = new THREE.Group();
  drawer.add(slide);
  const inside = stack(slide);
  front(inside, 0.81);
  inside.put(mats.iron, new THREE.BoxGeometry(0.72, 0.008, 0.44), [0, 0.74, 0.03]);
  for (const sx of [-1, 1]) inside.put(mats.iron, new THREE.BoxGeometry(0.008, 0.1, 0.44), [sx * 0.356, 0.785, 0.03]);
  inside.put(look.red, new THREE.PlaneGeometry(0.7, 0.42).rotateX(-Math.PI / 2), [0, 0.7455, 0.03]);
  for (let k = 0; k < 6; k += 1) inside.put(k % 2 ? mats.steel : mats.brass, k % 2 ? bevelled(0.022, 0.012, 0.28, 0.004) : new THREE.CylinderGeometry(0.011, 0.014, 0.26, 10).rotateX(Math.PI / 2), [-0.28 + k * 0.11, 0.758, 0.04], [0, 0.1 * (k - 3), 0]);
  inside.done();
  return { slide };
}

// Shelves of spare parts by the wall: handwheels, coils, jars and boxes, and what is live among them (under-spares.js).
function spares(room, mats, pile, look, time) {
  const frame = spot(3.35, 6.1);
  liveSpares(room, frame, time);
  pile.at(frame);
  // The rack: angle-iron posts, pressed steel shelves with turned lips.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    pile.put(mats.iron, bevelled(0.04, 2.36, 0.006, 0.002), [sx * 0.9, 1.18, sz * 0.217]);
    pile.put(mats.iron, bevelled(0.006, 2.36, 0.04, 0.002), [sx * 0.917, 1.18, sz * 0.2]);
    for (let k = 0; k < 11; k += 1) pile.put(look.dark, new THREE.CircleGeometry(0.007, 6).rotateY(sz > 0 ? 0 : Math.PI), [sx * 0.9, 0.12 + k * 0.21, sz * 0.2205]);
  }
  for (const y of [0.15, 0.7, 1.25, 1.8, 2.28]) {
    pile.put(look.shelf, bevelled(1.8, 0.012, 0.42, 0.003), [0, y + 0.01, 0]);
    for (const z of [-0.212, 0.212]) pile.put(look.shelf, bevelled(1.8, 0.04, 0.008, 0.002), [0, y - 0.004, z]);
  }
  for (let k = 0; k < 3; k += 1) {
    const at = [-0.6 + k * 0.24, 0.29, 0.06];
    pile.put(look.red, new THREE.TorusGeometry(0.09, 0.013, 8, 24), at, [1.2, 0, 0.3 * k]);
    for (const turn of [0, 1.05, 2.1]) pile.put(look.red, new THREE.BoxGeometry(0.17, 0.012, 0.008), at, [1.2, 0, turn + 0.3 * k]);
  }
  for (let k = 0; k < 6; k += 1) pile.put(mats.copper, new THREE.TorusGeometry(0.12 - 0.004 * (k % 2), 0.017, 8, 30).rotateX(Math.PI / 2), [0.5, 0.185 + k * 0.032, 0]);
  pile.at(null);
  crateOf(pile, mats, look, within(frame, [-0.62, 0.718, 0], [0, -0.06, 0]), 0.36, 14);
  pile.at(frame);
  for (let k = 0; k < 6; k += 1) jar(pile, mats, look, [-0.75 + k * 0.15, 2.297, 0.05 - 0.08 * (k % 2)], 0.13 + 0.05 * jit(k, 45), 0.05 + 0.01 * jit(k, 46), [look.amberGlass, look.smokeGlass, look.greenGlass][k % 3]);
  pile.put(look.slate, bevelled(0.4, 0.16, 0.3, 0.012), [0.5, 2.376, 0], [0, 0.15, 0]);
  pile.at(null);
  // Crates, a spare length of rotor glass in a cradle and a coil of heavy cable, by the far wall.
  CRATES.forEach(([a, r, y, s, turn], i) => crateOf(pile, mats, look, new THREE.Matrix4().compose(new THREE.Vector3(...polar(a, r, UNDER + y)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a + turn + Math.PI, 0)), new THREE.Vector3(1, 1, 1)), s, 20 + i * 5));
  pile.at(spot(1.55, 5.75));
  for (const sx of [-0.8, 0.8]) {
    pile.put(look.wood, plateOf([[-0.27, 0], [0.27, 0], [0.27, 0.36], ...Array.from({ length: 11 }, (_, k) => { const b = -0.55 - (k / 10) * (Math.PI - 1.1); return [0.33 * Math.cos(b), 0.62 + 0.33 * Math.sin(b)]; }), [-0.27, 0.36]], 0.09, 0.006), [sx, 0, 0], [0, Math.PI / 2, 0]);
    pile.put(look.wood, bevelled(0.16, 0.06, 0.7, 0.01), [sx, 0.03, 0]);
  }
  pile.put(look.wood, bevelled(1.5, 0.07, 0.07, 0.01), [0, 0.1, 0]);
  pile.put(look.tube, new THREE.CylinderGeometry(0.32, 0.32, 2.2, 40, 1, true).rotateZ(Math.PI / 2), [0, 0.62, 0]);
  pile.put(look.tube, new THREE.CylinderGeometry(0.27, 0.27, 2.2, 32, 1, true).rotateZ(Math.PI / 2), [0, 0.62, 0]);
  for (const sx of [-1.1, 1.1]) for (const off of [-0.03, 0.03]) pile.put(mats.brass, new THREE.TorusGeometry(0.322, 0.017, 7, 28).rotateY(Math.PI / 2), [sx + off, 0.62, 0]);
  for (const sx of [-0.4, 0.4]) pile.put(mats.brass, new THREE.TorusGeometry(0.325, 0.013, 6, 28).rotateY(Math.PI / 2), [sx, 0.62, 0]);
  pile.at(null);
  for (let k = 0; k < 6; k += 1) pile.put(k % 3 ? look.rubber : look.flexRed, new THREE.TorusGeometry(0.42 - 0.03 * (k % 2) - 0.02 * jit(k, 47), 0.036, 7, 26).rotateX(Math.PI / 2), polar(0.9 + 0.004 * (k % 3), 6.2, UNDER + 0.037 + k * 0.062));
  // The fuse board on the wall by the hanging lamp: a steel case, three gauges under glass, a row of
  // china fuses in brass clips; and a big knife switch under it on its slate.
  pile.at(spot(5.55, ROOM - 0.12));
  pile.put(look.boardFace, new THREE.PlaneGeometry(1.0, 1.0), [0, 1.65, 0]);
  pile.put(look.slate, new THREE.BoxGeometry(1.08, 1.08, 0.06), [0, 1.65, -0.035]);
  for (const side of [-1, 1]) {
    pile.put(look.slate, bevelled(1.1, 0.05, 0.07, 0.008), [0, 1.65 + side * 0.525, 0.01]);
    pile.put(look.slate, bevelled(0.05, 1.1, 0.07, 0.008), [side * 0.525, 1.65, 0.01]);
    for (const y of [-1, 1]) pile.put(mats.brass, new THREE.SphereGeometry(0.014, 9, 6), [side * 0.525, 1.65 + y * 0.525, 0.046]);
  }
  for (let i = 0; i < 3; i += 1) {
    const at = [-0.3 + i * 0.3, 1.93, 0.012];
    pile.put(mats.brass, turned([[0.112, 0], [0.116, 0.01], [0.112, 0.03], [0.1, 0.034], [0.096, 0.02]], 36).rotateX(Math.PI / 2), [at[0], at[1], 0.004]);
    pile.put(look.red, new THREE.BoxGeometry(0.004, 0.075, 0.003).translate(0, 0.028, 0), at, [0, 0, -0.95 + i]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.009, 9, 6), at);
  }
  for (let i = 0; i < 8; i += 1) {
    const x = -0.37 + i * 0.1 + 0.02;
    pile.put(i % 3 ? look.cream : look.red, turned([[0.016, -0.05], [0.021, -0.045], [0.021, 0.045], [0.016, 0.05]], 14), [x, 1.68, 0.03]);
    for (const y of [-0.056, 0.056]) pile.put(mats.brass, bevelled(0.034, 0.018, 0.04, 0.004), [x, 1.68 + y, 0.022]);
  }
  pile.put(look.slate, bevelled(0.3, 0.4, 0.05, 0.008), [0, 0.93, 0.0]);
  for (const x of [-0.06, 0.06]) {
    pile.put(mats.copper, bevelled(0.022, 0.27, 0.007, 0.002), [x, 0.99, 0.09], [0.35, 0, 0]);
    for (const y of [0.8, 1.06]) pile.put(mats.brass, bevelled(0.04, 0.04, 0.04, 0.006), [x, y, 0.04]);
  }
  pile.put(look.rubber, bevelled(0.15, 0.022, 0.022, 0.006), [0, 1.12, 0.137]);
  pile.put(look.wood, turned([[0.008, 0], [0.013, 0.02], [0.018, 0.07], [0.012, 0.11], [0, 0.118]], 14), [0, 1.125, 0.14], [0.35, 0, 0]);
  pile.at(null);
}

// The hammock, slung between two iron struts by the wall: striped canvas, a dented pillow, a wool
// blanket half off it and a book left open face down, with a crate beside it for a table. It
// swings when pushed, and sways while the TARDIS flies.
function hammock(room, mats, pile, look) {
  const a = KEEP.hammock.facing - Math.PI;
  const frame = spot(a, 5.5);
  const hook = 1.55;
  pile.at(frame);
  for (const sx of [-1.75, 1.75]) {
    pile.put(mats.iron, bevelled(0.1, CEIL - UNDER, 0.012, 0.003), [sx, (CEIL - UNDER) / 2, 0.05]);
    pile.put(mats.iron, bevelled(0.1, CEIL - UNDER, 0.012, 0.003), [sx, (CEIL - UNDER) / 2, -0.05]);
    pile.put(mats.iron, new THREE.BoxGeometry(0.012, CEIL - UNDER, 0.09), [sx, (CEIL - UNDER) / 2, 0]);
    pile.put(mats.iron, bevelled(0.26, 0.03, 0.26, 0.006), [sx, 0.015, 0]);
    for (const x of [-0.1, 0.1]) for (const z of [-0.1, 0.1]) pile.put(mats.steel, new THREE.CylinderGeometry(0.014, 0.014, 0.016, 6), [sx + x, 0.036, z]);
    pile.put(mats.brass, new THREE.TorusGeometry(0.045, 0.01, 9, 24), [sx * 0.96, hook, 0], [0, Math.PI / 2, 0]);
    pile.put(mats.brass, new THREE.CylinderGeometry(0.012, 0.016, 0.06, 10).rotateZ(Math.PI / 2), [sx * 0.982, hook + 0.045, 0]);
  }
  crateOf(pile, mats, look, within(frame, [-2.35, 0, 0.25], [0, 0.3, 0]), 0.5, 51);
  pile.at(frame);
  pile.put(look.cream, turned([[0, 0], [0.036, 0], [0.041, 0.006], [0.045, 0.1], [0.041, 0.1], [0.04, 0.07], [0, 0.07]], 22), [-2.22, 0.503, 0.36]);
  const books = stock('under');                     // three books, for when nothing needs mending (books.js)
  books.pile({ frame, at: [-2.42, 0.503, 0.15], turn: 0.1, many: 3, most: 0.24 });
  books.done(room, { glow: 0.06 });
  pile.at(null);
  const hung = new THREE.Group();
  hung.name = 'tardis-under-hammock';
  hung.applyMatrix4(frame);
  room.add(hung);
  const push = new THREE.Group();
  push.position.y = hook;
  hung.add(push);
  const sway = new THREE.Group();
  push.add(sway);
  const bed = new THREE.Mesh(slung(2.1, 0.95, 0.42, 28, 12), look.canvas);
  bed.position.y = 0.95 - hook;
  sway.add(bed);
  const rig = stack(sway);
  for (const sx of [-1, 1]) {
    rig.put(look.wood, turned([[0.0, -0.49], [0.016, -0.488], [0.022, -0.46], [0.025, 0], [0.022, 0.46], [0.016, 0.488], [0, 0.49]], 14).rotateX(Math.PI / 2), [sx * 1.05, 1.07 - hook, 0]);
    for (const sz of [-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42]) {
      rig.bar(look.rope, [sx * 1.68, 0, 0], [sx * 1.05, 1.085 - hook, sz], 0.0055, 6);
      rig.put(look.rope, new THREE.TorusGeometry(0.027, 0.0065, 5, 10), [sx * 1.05, 1.07 - hook, sz]);
    }
  }
  // The pillow: plump, its corners drawn out, dented where a head has been.
  const pillow = new THREE.SphereGeometry(1, 26, 16);
  const p = pillow.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const square = (v, w) => Math.sign(v) * Math.abs(v) ** 0.55 * (1 - 0.1 * (1 - Math.abs(w)));
    const dent = y > 0 ? 0.5 * Math.exp(-(((x - 0.05) / 0.45) ** 2 + (z / 0.5) ** 2)) : 0;
    p.setXYZ(i, square(x, z) * 0.19, y * 0.095 * (1 - dent) + 0.006 * Math.sin(x * 9 + z * 6), square(z, x) * 0.29);
  }
  pillow.computeVertexNormals();
  rig.put(look.cream, pillow, [-0.76, 0.84 - hook, 0], [0, 0, -0.38]);
  // The blanket, lying in folds, one side of it hanging over.
  const wool = slung(2.1, 0.95, 0.42, 34, 18, -0.08, 0.86, 1.16, 0.03);
  const w = wool.attributes.position;
  for (let i = 0; i < w.count; i += 1) {
    const [x, y, z] = [w.getX(i), w.getY(i), w.getZ(i)];
    const over = Math.max(0, Math.abs(z) - 0.44);
    const edge = Math.min(1, Math.abs(x + 0.08) * 8);
    w.setXYZ(i, x + 0.02 * Math.sin(z * 14), y + 0.014 * (Math.sin(x * 17 + z * 5) + 0.7 * Math.sin(x * 31 - z * 9)) * edge + 0.02 - over * 1.6 + 0.018 * Math.exp(-(((x + 0.05) / 0.06) ** 2)), z - Math.sign(z) * over * 0.5);
  }
  wool.computeVertexNormals();
  rig.put(look.blanket, wool, [0, 0.95 - hook, 0]);
  const left = stock('under', 100);
  left.one({ at: [-0.19, 0.592 - hook, 0.06], turn: 0.3, lie: 'face', most: 0.23, fits: (book) => book.bound !== 'file' });
  left.done(sway, { glow: 0.06 });
  rig.done();
  return { push, sway };
}

// The mechanic's creeper the Doctor lies on to work under things, left by the roots: slats on a red
// steel frame with a padded headrest, on castors; and a leather bag of tools beside it, open. It
// rolls when nudged.
function creeper(room, mats, look) {
  const a = 5.15;
  const holder = new THREE.Group();
  holder.name = 'tardis-under-creeper';
  holder.applyMatrix4(spot(a, 2.75));
  room.add(holder);
  const roll = new THREE.Group();
  holder.add(roll);
  const bits = stack(roll);
  for (const sx of [-0.235, 0.235]) bits.put(look.chest, bevelled(0.035, 0.035, 1.05, 0.006), [sx, 0.105, 0]);
  for (const sz of [-0.508, 0.508]) bits.put(look.chest, bevelled(0.5, 0.035, 0.035, 0.006), [0, 0.105, sz]);
  for (let k = 0; k < 6; k += 1) bits.put(look.wood, bevelled(0.068, 0.016, 1.0, 0.005), [-0.19 + k * 0.076, 0.127, 0]);
  bits.put(look.leather, bevelled(0.42, 0.055, 0.26, 0.022), [0, 0.16, -0.36], [0.08, 0, 0]);
  for (const z of [-0.4, -0.32]) bits.put(look.dark, new THREE.BoxGeometry(0.4, 0.003, 0.004), [0, 0.189 - (z + 0.36) * 0.08, z]);
  for (const sx of [-0.2, 0.2]) for (const sz of [-0.42, 0, 0.42]) {
    bits.put(look.rubber, new THREE.CylinderGeometry(0.036, 0.036, 0.024, 16).rotateZ(Math.PI / 2), [sx, 0.036, sz]);
    bits.put(mats.steel, bevelled(0.036, 0.035, 0.03, 0.004), [sx, 0.075, sz]);
  }
  bits.done();
  // The bag: soft sides leaning in to a brass-jawed mouth left open, a strap over it.
  const bag = stack(holder);
  const side = [[-0.12, 0], [0.12, 0], [0.135, 0.04], [0.12, 0.13], [0.06, 0.215], [-0.06, 0.215], [-0.12, 0.13], [-0.135, 0.04]];
  bag.at(new THREE.Matrix4().compose(new THREE.Vector3(0.55, 0.0, 0.25), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3 + Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1)));
  bag.put(look.leather, plateOf(side, 0.46, 0.02), [0, 0, 0]);
  bag.put(look.dark, bevelled(0.09, 0.01, 0.38, 0.003), [0, 0.215, 0]);
  for (const x of [-0.055, 0.055]) bag.put(mats.brass, bevelled(0.012, 0.018, 0.42, 0.004), [x, 0.222, 0]);
  for (const x of [-0.065, 0.065]) {
    bag.put(look.leather, new THREE.TorusGeometry(0.075, 0.009, 8, 20, Math.PI).rotateY(Math.PI / 2), [x, 0.205, 0], [0, 0, x > 0 ? -0.9 : 0.9]);
    for (const z of [-0.14, 0.14]) bag.put(look.leather, bevelled(0.012, 0.19, 0.035, 0.004), [x * 1.92, 0.095, z], [0, 0, x > 0 ? 0.06 : -0.06]);
    for (const z of [-0.14, 0.14]) bag.put(mats.brass, bevelled(0.012, 0.035, 0.045, 0.004), [x * 2.02, 0.12, z]);
  }
  bag.put(look.wood, new THREE.CylinderGeometry(0.013, 0.016, 0.2, 10), [0.01, 0.27, 0.08], [0.4, 0, -0.2]);
  bag.at(new THREE.Matrix4().compose(new THREE.Vector3(0.5, 0.008, 0.62), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.6)), new THREE.Vector3(1, 1, 1)));
  spanner(bag, mats.steel, [0, 0, 0], 0.22);
  bag.done();
  return { roll };
}

// The lamp hung on its flex from a joist, in a wire cage, by the fuse board. It swings in flight.
function hangingLamp(room, mats, look) {
  const pivot = new THREE.Group();
  pivot.position.set(...polar(...HUNG_LAMP, CEIL - 0.22));
  room.add(pivot);
  const drop = 0.32;
  const bits = stack(pivot);
  bits.bar(look.rubber, [0, 0, 0], [0, -drop, 0], 0.008, 8);
  bits.put(mats.brass, turned([[0.05, -0.085], [0.054, -0.08], [0.05, -0.05], [0.046, -0.02], [0.02, 0], [0.012, 0.02], [0, 0.022]], 22), [0, -drop, 0]);
  for (const [r, y] of [[0.052, 0.075], [0.1, 0.2]]) bits.put(mats.iron, new THREE.TorusGeometry(r, 0.0045, 6, 26).rotateX(Math.PI / 2), [0, -drop - y, 0]);
  for (let k = 0; k < 6; k += 1) {
    const b = (k / 6) * TAU;
    bits.bar(mats.iron, [0.05 * Math.sin(b), -drop - 0.06, 0.05 * Math.cos(b)], [0.1 * Math.sin(b), -drop - 0.2, 0.1 * Math.cos(b)], 0.0045, 6);
    bits.bar(mats.iron, [0.1 * Math.sin(b), -drop - 0.2, 0.1 * Math.cos(b)], [0.02 * Math.sin(b), -drop - 0.32, 0.02 * Math.cos(b)], 0.0045, 6);
  }
  bits.done();
  const bulb = new THREE.Mesh(turned([[0, -0.07], [0.026, -0.064], [0.048, -0.045], [0.058, -0.015], [0.05, 0.02], [0.03, 0.055], [0.022, 0.085]], 22), look.bulb.clone());
  bulb.position.y = -drop - 0.19;
  pivot.add(bulb);
  const halo = glow(pivot, '#FFC07A', 1.2, 0, -drop - 0.19, 0, 0.7);
  const light = new THREE.PointLight('#FFB868', 2.2, 11, 1);
  light.position.y = -drop - 0.25;
  pivot.add(light);
  return { pivot, light, bulb, halo, full: light.intensity, color: light.color.clone(), white: bulb.material.color.clone(), warm: halo.material.color.clone() };
}

// Specks of dust turning in the light.
function dust(room) {
  const count = 260;
  const home = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const a = jit(i, 21) * TAU;
    const r = 2.0 + Math.sqrt(jit(i, 22)) * 4.2;
    home.set(polar(a, r, UNDER + 0.3 + jit(i, 23) * 2.3), i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(home.slice(), 3));
  const speck = new THREE.PointsMaterial({ color: '#FFD9A0', size: 0.03, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  speck.map = canvasTex(32, 32, drawHalo);
  const points = new THREE.Points(geometry, speck);
  room.add(points);
  return { points, home };
}

///////////////
// Materials
///////////////

// What this room's metal mirrors: its own lamps on its own dark, so that gloss reads as gloss: the
// long warm panels overhead, the ring of amber lamps round the wall, the heart's gold low in the
// middle, a brown dusk between. Drawn once as a small map of the whole round in light, not colour,
// and blurred by three for each roughness. `seen` is 'room', or the same round as the stair's handrails
// ('left', 'right') and their posts ('post') show it to one at its foot, one line of light down the length of each. Null where nothing is worn (Node, the lowest level).
const dusks = {};
function around(seen = 'room') {
  if (dusks[seen] !== undefined) return dusks[seen];
  if (plain || typeof globalThis.document?.createElementNS !== 'function') return (dusks[seen] = null);
  const bar = seen !== 'room';
  const [w, h] = [192, 96];
  const data = new Uint16Array(w * h * 4);
  const half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < h; j += 1) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i += 1) {
      const lon = ((i + 0.5) / w - 0.5) * TAU;
      const a = Math.PI / 2 - lon;                  // the room's bearing that way
      const rise = Math.max(0, Math.sin(lat));
      const near = (n, off) => Math.abs((((a / TAU) * n + off) % 1 + 1) % 1 - 0.5) / n * TAU * Math.cos(lat);
      const lamps = Math.exp(-((near(12, 0.5) / 0.09) ** 2) - (((lat - 0.12) / 0.085) ** 2));
      const panels = Math.exp(-((near(9, 0.2) / 0.075) ** 2)) * Math.min(1, Math.max(0, (lat - 0.42) / 0.1)) * Math.min(1, Math.max(0, (1.25 - lat) / 0.15));
      const round = Math.exp(-(((lat - 0.78) / 0.13) ** 2));   // the panels run together, as a long tube sees them
      const wall = Math.exp(-(((lat - 0.02) / 0.3) ** 2));
      const low = Math.max(0, -Math.sin(lat));
      const rgb = [0.035 + 0.05 * rise + 0.11 * wall + 0.1 * low, 0.021 + 0.03 * rise + 0.055 * wall + 0.05 * low, 0.011 + 0.016 * rise + 0.02 * wall + 0.018 * low];
      if (!bar) {
        [6.5, 3.1, 0.9].forEach((v, c) => { rgb[c] += v * lamps; });
        [7, 5.1, 3].forEach((v, c) => { rgb[c] += v * panels; });
        [3.2, 2.2, 1.25].forEach((v, c) => { rgb[c] += v * round; });
      } else {
        const out = Math.cos(lat) * Math.cos(a - STAIR);
        const side = Math.cos(lat) * Math.sin(a - STAIR);
        if (seen === 'post') {                      // the heart behind one at the stair's foot, tall in the posts
          const heart = out < 0 ? 30 * Math.exp(-(((side - 0.1) / 0.08) ** 2) - (((lat + 0.05) / 0.6) ** 2)) + 1.6 * Math.exp(-((side / 0.45) ** 2)) : 0;
          [1, 0.72, 0.42].forEach((v, c) => { rgb[c] += v * heart; });
        } else {                                    // the panels overhead, down the length of the rail
          const off = 0.59 * out - 0.52 * Math.sin(lat) + 0.62 * (seen === 'left' ? -1 : 1) * side;
          const toward = -0.47 * out + 0.42 * Math.sin(lat) - 0.777 * (seen === 'left' ? 1 : -1) * side;  // back past the one who looks
          const line = toward > 0 ? 30 * Math.exp(-((off / 0.1) ** 2)) + 5 * Math.exp(-((off / 0.5) ** 2)) : 0;
          [1, 0.8, 0.58].forEach((v, c) => { rgb[c] += v * line; });
        }
      }
      rgb.forEach((v, c) => { data[(j * w + i) * 4 + c] = half(v * 0.13); });
      data[(j * w + i) * 4 + 3] = half(1);
    }
  }
  const dusk = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  dusk.mapping = THREE.EquirectangularReflectionMapping;
  dusk.magFilter = THREE.LinearFilter;
  dusk.minFilter = THREE.LinearFilter;
  dusk.needsUpdate = true;
  // The blurred map the materials read, laid out as three's own (PMREMGenerator) and black until
  // blur() fills it. three would make one itself from the drawn map, but while the room is compiled
  // ahead of being seen (hangar.js), which the rig that photographs it does not paint: black there.
  const size = 256;
  const target = new THREE.WebGLCubeRenderTarget(size, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
  for (let side = size; side >= 8; side /= 2) target.texture.mipmaps.push({ width: side, height: side });
  target.texture.isPMREMTexture = true;
  target.texture.name = 'tardis-under-dusk';
  dusks[seen] = target.texture;
  drawn.push([dusk, target]);
  return target.texture;
}

// Fill the blurred maps as `mesh` is drawn, which is where the renderer comes from: one a picture, so
// that no one picture waits for them all.
const drawn = [];
function blur(mesh) {
  let maker = null;
  mesh.onBeforeRender = (renderer) => {
    const next = drawn.shift();
    if (!next) return;
    maker ??= new THREE.PMREMGenerator(renderer);
    maker.fromEquirectangular(next[0], next[1]);
    next[0].dispose();
    if (drawn.length) return;
    maker.dispose();
    maker = null;
  };
}

// The room's things drawn once each, seen or not, one more every picture from the first it is in: a
// thing's shader is linked and its pictures handed to the graphics card when it is first drawn, which
// all at once, as one turned round down here, held the page up for a third of a second.
function firstDrawn(room) {
  const waiting = [];
  room.traverseVisible((part) => {
    if ((part.isMesh || part.isPoints || part.isSprite) && part.frustumCulled) waiting.push(part);
  });
  let part = null;
  let done = true;
  const shown = (o) => !o || (o.visible && shown(o.parent));
  return () => {
    if (part && !done && shown(part)) return;
    if (part) part.frustumCulled = true;
    part = waiting.shift() ?? null;
    if (!part) return;
    const own = part;
    const after = own.onAfterRender;
    done = false;
    own.frustumCulled = false;
    own.onAfterRender = (...drawnBy) => {
      own.onAfterRender = after;
      after.apply(own, drawnBy);
      if (own === part) done = true;
    };
  };
}

// A material that mirrors the room `much`.
function mirrors(material, much = 1, seen = 'room') {
  const room = around(seen);
  if (room) {
    material.envMap = room;
    material.envMapIntensity = much;
  }
  return material;
}

// Smooth worn metal that mirrors the room: its colour, how rough and how metal, how much it mirrors,
// and its wear (worn.js metal()).
function worked(color, rough, shine, much, how = {}) {
  return mirrors(metal(std(color, { rough, metal: shine, flat: false }), how), much);
}

// The shared kit's metals as this room lights them.
function metals(mats) {
  return {
    ...mats,
    brass: worked('#B08A52', 0.32, 0.75, 1.1, { bare: '#F0D090', grime: 0.6 }),
    copper: worked('#A06A46', 0.32, 0.8, 1.1, { bare: '#E8B080', grime: 0.5 }),
    iron: worked('#4C463E', 0.46, 0.5, 1, { bare: '#8A7C6A', grime: 0.5, chips: 0.05 }),
    steel: worked('#8E8C84', 0.34, 0.75, 1, { bare: '#D8D4C8', grime: 0.55 }),
    bronze: worked('#5C4A34', 0.46, 0.55, 0.9, { bare: '#B89868' }),
  };
}

// A ball of light that reads round: `color` in the middle of what is seen of it, falling away toward
// its rim to `rim`; with `soft`, clear there.
function ember(color, rim, soft = false) {
  const material = basic(color, soft ? { opacity: 0.55, additive: true, fog: false } : { fog: false });
  const edge = { value: new THREE.Color(rim) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.emberRim = edge;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmber;\nvarying vec3 vToward;').replace('#include <project_vertex>', '#include <project_vertex>\n  vEmber = normalMatrix * normal;\n  vToward = - mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmber;\nvarying vec3 vToward;\nuniform vec3 emberRim;').replace('#include <color_fragment>', `#include <color_fragment>\n  float face = abs( dot( normalize( vEmber ), normalize( vToward ) ) );\n  diffuseColor.rgb = mix( emberRim, diffuseColor.rgb, smoothstep( 0.1, 0.95, face ) );${soft ? '\n  diffuseColor.a *= face * face * face;' : ''}`);
  };
  material.customProgramCacheKey = () => `tardis-under-ember${soft}`;
  return material;
}

// Clear glass: nearly nothing looked straight through, bright along its edges where it turns away.
function pane(color, body, edge) {
  const material = basic(color, { opacity: 1, additive: true, side: THREE.DoubleSide, fog: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmber;\nvarying vec3 vToward;').replace('#include <project_vertex>', '#include <project_vertex>\n  vEmber = normalMatrix * normal;\n  vToward = - mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmber;\nvarying vec3 vToward;').replace('#include <color_fragment>', `#include <color_fragment>\n  float face = abs( dot( normalize( vEmber ), normalize( vToward ) ) );\n  diffuseColor.a *= ${body.toFixed(3)} + ${edge.toFixed(3)} * pow( 1.0 - face, 3.0 );`);
  };
  material.customProgramCacheKey = () => `tardis-under-pane${body}-${edge}`;
  return material;
}

// A lamp's gleam along what runs round the wall, whichever way it is looked at from the middle: on the
// side of it that faces in and up (`rise`; below nought, down), `sharp` across it, and `broken` along it.
function gleam(material, color, rise, sharp, broken = 0) {
  const [made, key] = [material.onBeforeCompile, material.customProgramCacheKey];
  const tint = { value: new THREE.Color(color) };
  material.onBeforeCompile = (shader, renderer) => {
    made.call(material, shader, renderer);
    shader.uniforms.gleamTint = tint;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGleam;').replace('#include <project_vertex>', '#include <project_vertex>\n  vGleam = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGleam;\nuniform vec3 gleamTint;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec2 gleamIn = - normalize( vGleam.xz );
  float gleamAt = atan( vGleam.x, vGleam.z ) * 40.0;
  float gleamGap = sin( gleamAt * 1.9 ) * sin( gleamAt * 4.3 + 1.0 ) + 0.5 * sin( gleamAt * 11.7 ) * sin( gleamAt * 17.3 + 2.0 );
  float gleaming = pow( max( dot( inverseTransformDirection( normal, viewMatrix ), normalize( vec3( gleamIn.x, ${rise.toFixed(3)}, gleamIn.y ) ) ), 0.0 ), ${sharp.toFixed(1)} );
  totalEmissiveRadiance += gleamTint * gleaming * mix( 1.0, smoothstep( -0.7, 0.8, gleamGap ), ${broken.toFixed(2)} );`);
  };
  material.customProgramCacheKey = () => `${key.call(material)}-gleam${rise}-${sharp}-${broken}`;
  return material;
}

// A drawn surface on a worn material: sheet()'s maps under worn.js's grime and dents.
function dressed(maps, o, how, much) {
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 1, metal: o.metal ?? 0, side: o.side, flat: false });
  Object.assign(material, maps);
  if (o.bump) material.normalScale.setScalar(o.bump);
  if (o.metre) material.userData.metre = o.metre;
  if (o.glow) {
    material.emissive.set(o.glow);
    material.emissiveMap = maps.map;
  }
  return mirrors(metal(material, how), much);
}

// A baked light on a material, from a drawing of where the lamps' light falls.
function lamplit(material, texture, strength) {
  material.lightMap = texture;
  material.lightMapIntensity = strength;
  return material;
}

// The light the long panels throw on the ring beams between them, round one panel's share of them.
function drawBeamLight(pen, w, h) {
  pen.fillStyle = '#26160A';
  pen.fillRect(0, 0, w, h);
  const pool = pen.createLinearGradient(0, 0, w, 0);
  for (const [at, ink] of [[0, 'rgba(255,190,110,0)'], [0.28, 'rgba(255,190,110,0.25)'], [0.5, 'rgba(255,204,130,0.95)'], [0.72, 'rgba(255,190,110,0.25)'], [1, 'rgba(255,190,110,0)']]) pool.addColorStop(at, ink);
  pen.fillStyle = pool;
  pen.fillRect(0, 0, w, h);
}

// The handrails' aged copper, one for each side, and their posts' old brass, gone grey-green toward
// the top, and steel rubbed bright: the stair has its own of each, unshaded, and the room its own.
function rails() {
  const copper = (side) => mirrors(worked('#A8764E', 0.26, 0.92, 1, { bare: '#F0C090', grime: 0.45, relief: 0.08, scale: 4, chips: 0, dirt: '#3E2212' }), 1.25, side);
  const patina = dressed(sheet(64, 512, drawPost, 1, 1, 1), { metal: 0.72 }, { scale: 5, grime: 0.35, chips: 0, relief: 0.12, dirt: '#3A3A28' }, 1);
  return {
    copper: copper('left'),
    copperRight: copper('right'),
    patina: mirrors(patina, 1.5, 'post'),
    worn: worked('#B8A080', 0.36, 0.7, 1.1, { bare: '#FFF0D8', grime: 0.5, chips: 0.08 }),
    rubbed: worked('#5E5042', 0.55, 0.35, 0.4, { bare: '#8A7658', grime: 0.7, chips: 0 }),
  };
}

// A handrail's post, foot to head: brass worn golden low down, browner in the middle, a grey-green
// tarnish thickening toward the rail.
function drawPost(part) {
  return (pen, w, h) => {
    const up = pen.createLinearGradient(0, h, 0, 0);
    for (const [at, tint] of part === 'map' ? [[0, '#8A6C46'], [0.35, '#9A7A4C'], [0.6, '#8E744C'], [0.85, '#806C4C'], [1, '#74694E']] : part === 'high' ? [[0, '#A0A0A0'], [1, '#A0A0A0']] : [[0, '#343434'], [0.5, '#3E3E3E'], [1, '#666666']]) up.addColorStop(at, tint);
    pen.fillStyle = up;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k += 1) {
      const y = jit(k, 871) * h;
      const high = 1 - y / h;
      const color = part === 'map' ? (k % 3 ? `rgba(104,120,98,${0.05 + 0.3 * high * high})` : 'rgba(70,44,22,0.2)') : part === 'high' ? 'rgba(120,120,120,0.4)' : 'rgba(170,170,170,0.45)';
      bloom(pen, jit(k, 872) * w, y, 5 + 12 * jit(k, 873), 14, k + 870, color);
    }
  };
}

// A surface whose light is drawn on it, so that it looks as drawn under any lamp: the stair's steel,
// lit by its own cells and not by the cold light of the room above. A little gloss over it, unless
// it mirrors nothing (`much` 0).
function selfLit(texture, much = 0.4, rough = 0.45) {
  if (!much) return Object.assign(basic('#FFFFFF'), { map: texture, toneMapped: true });
  const material = std('#000000', { rough, flat: false, emissive: '#FFFFFF' });
  material.emissiveMap = texture;
  return mirrors(material, much);
}

// The materials only this level needs; the rest come from the shared kit.
function looks() {
  const steel = sheet(512, 512, drawSteel, 1, 1, 2);
  const board = sheet(512, 256, drawWood, 1, 1, 2);
  const wallLight = tiled(2048, 128, drawWallLight, 1, 1);
  const beamLight = tiled(128, 8, drawBeamLight, 24, 1);
  beamLight.offset.set(0.5 - (24 * 0.13) / TAU, 0);
  const plan = (part) => canvasTex(384, 384, drawPlan(part));
  const hoop = () => {
    const maps = {};
    for (const [name, texture] of Object.entries(steel)) {
      maps[name] = texture.clone();
      maps[name].repeat.set(44, 0.22);
    }
    return maps;
  };
  const floorMaps = sheet(1024, 1024, drawPlates, 6, 6, 3.2);
  const floor = dressed(floorMaps, { metal: 0.35, bump: 0.9 }, { scale: 2, grime: 0.55, chips: 0.02, relief: 0.15, bare: '#A08E72' }, 0.9);
  floor.emissive.set('#FFFFFF');
  floor.emissiveMap = tiled(512, 512, drawPlates('glow'), 6, 6);
  floor.emissiveIntensity = 0.9;
  const wear = { scale: 3, grime: 0.6, chips: 0.02, relief: 0.2 };
  const glass = pane('#9CF8E0', 0.07, 0.6);
  return {
    ...rails(),
    wall: lamplit(dressed(sheet(1024, 512, drawBulkhead, PANELS / 3, 1, 2, 0.5), { metal: 0.35, side: THREE.BackSide }, { scale: 2, grime: 0.4, chips: 0.012, relief: 0.18, bare: '#B09468' }, 0.6), wallLight, 6.5),
    onWall: lamplit(worked('#544A3A', 0.6, 0.3, 0.35, wear), wallLight, 6.5),
    floor: lamplit(floor, plan('floor'), 4),
    lamp: (() => { const m = basic('#FFFFFF', { fog: false }); m.map = canvasTex(128, 128, drawLamp); return m; })(),
    rim: worked('#7A6A50', 0.42, 0.6, 1, { bare: '#C09A62', grime: 0.5 }),
    darkPipe: gleam(worked('#3E3832', 0.3, 0.55, 3, { bare: '#6A5C4C', grime: 0.5 }), '#6A4C30', 0.9, 60, 0.6),
    cord: gleam(mirrors(std('#352C22', { rough: 0.36, metal: 0.15, flat: false }), 2.4), '#4E3018', -0.2, 16, 0.35),
    blackCord: gleam(mirrors(std('#1C1815', { rough: 0.5, flat: false }), 0.9), '#3E2614', -0.2, 20, 0.35),
    redPipe: gleam(dressed(sheet(512, 256, drawPaint, 1, 1, 1.4), { metal: 0.4 }, { scale: 3, grime: 0.3, chips: 0, relief: 0.1 }, 4.2), '#E09C60', 0.9, 80, 0.7),
    beam: dressed(steel, { metal: 0.35, metre: 0.9, glow: '#54452E' }, wear, 0.8),
    hub: dressed(sheet(1024, 1024, drawHub, 1, 1, 2.5, 0.5), { metal: 0.4, glow: '#4A3A24' }, { scale: 3, grime: 0.5, chips: 0.02, relief: 0.15 }, 1),
    wellBeam: dressed(sheet(512, 512, (part) => drawSteel(part, true), 1, 1, 2), { color: '#40342A', metal: 0.2, metre: 1.1, glow: '#160E07' }, { ...wear, chips: 0 }, 0.35),
    block: worked('#8A7A62', 0.42, 0.45, 1.2, { bare: '#C8A878', grime: 0.5 }),
    ring: lamplit(dressed(hoop(), { metal: 0.25, color: '#8E5C3C' }, wear, 0.3), beamLight, 2.4),
    ringBack: lamplit(dressed(hoop(), { metal: 0.25, color: '#8E5C3C', side: THREE.BackSide }, wear, 0.3), beamLight, 2.4),
    grating: lamplit(mirrors(std('#5E4C38', { rough: 0.42, metal: 0.45, flat: false }), 0.9), plan('ceiling'), 6),
    frame: worked('#8A7C66', 0.45, 0.5, 1, { bare: '#B89868', grime: 0.5 }),
    diffuser: (() => { const m = basic('#FFFFFF', { fog: false }); m.map = canvasTex(64, 256, drawDiffuser); m.color.setRGB(1.3, 1.28, 1.55); return m; })(),
    stringer: worked('#5E5750', 0.48, 0.4, 0.8, { bare: '#A89880', grime: 0.7, chips: 0.05, relief: 0.4 }),
    nosing: worked('#80705A', 0.42, 0.5, 1.1, { bare: '#C8A878', grime: 0.6 }),
    rust: worked('#5A3A22', 0.62, 0.25, 0.3, { bare: '#7A5030', grime: 0.6 }),
    trim: selfLit(canvasTex(1024, 128, drawTrim), 0),
    coaming: Object.assign(selfLit(canvasTex(1024, 192, drawCoaming), 0), { toneMapped: false }),
    edge: selfLit(canvasTex(2048, 512, drawEdges), 0.3, 0.4),
    barTop: selfLit(canvasTex(2048, 512, drawTread), 0.6, 0.35),
    barSide: basic('#24150A'),
    cells: (() => { const m = basic('#FFFFFF'); m.map = canvasTex(2048, 256, drawCells); return m; })(),
    riser: selfLit(canvasTex(1024, 2048, drawRisers), 0),
    lining: (() => { const m = basic('#FFFFFF', { fog: false }); m.map = canvasTex(256, 512, drawLining); return m; })(),
    // Darkens what is behind it to its own colour's share.
    veil: (() => { const m = basic('#FFFFFF', { opacity: 1, depthWrite: false, fog: false }); m.toneMapped = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.ZeroFactor; m.blendDst = THREE.SrcColorFactor; return m; })(),
    pan: basic('#0A0603'),
    ...(() => {
      const maps = sheet(1024, 1024, drawBone, 1, 1, 3.4, 0.5);
      const finer = {};
      for (const [name, texture] of Object.entries(maps)) {
        finer[name] = texture.clone();
        finer[name].repeat.set(2, 2);
      }
      const how = { scale: 1.5, grime: 0.3, chips: 0, relief: 0.1, dirt: '#4A3218' };
      return {
        bone: dressed(maps, { metal: 0, color: '#F2EADA', glow: '#4A3C2A' }, how, 0.7),
        root: dressed(finer, { metal: 0, color: '#E4DAC2', glow: '#2C2216' }, how, 0.45),  // the cage's and the floor's, close round the heart
      };
    })(),
    shard: pane('#3CD8B0', 0.42, 1.3),
    stored: mirrors(std('#2C8C82', { rough: 0.08, metal: 0.4, emissive: '#0A3834', opacity: 0.86 }), 3.4),  // the same, cold on their shelf
    seam: basic('#B8682A'),
    dish: (() => {
      const maps = sheet(512, 256, drawDish, 6, 1, 2.5);
      const material = dressed(maps, { metal: 0.35 }, wear, 0.9);
      material.emissive.set('#FFFFFF');
      material.emissiveMap = tiled(512, 256, drawDish('glow'), 6, 1);
      material.emissiveIntensity = 0.9;
      return material;
    })(),
    rotor: basic('#46D8AC', { fog: false }),
    glass,
    glassClear: basic('#CFEFFF', { opacity: 0.25, additive: true, side: THREE.DoubleSide }),
    heart: ember('#FFF4CC', '#F08A20'),
    aura: ember('#FFB040', '#C04A08', true),
    bulb: basic('#FFF2D0'),
    dimBulb: basic('#6A5A40'),
    dark: std('#120D09', { rough: 0.9, flat: false }),
    paper: mirrors(std('#B8A888', { rough: 0.8, flat: false }), 0.4),
    card: painted(256, 160, drawCard, { rough: 0.9 }),
    board: dressed(board, { metre: 0.62, color: '#D8CDB8' }, { scale: 2, grime: 0.5, chips: 0, relief: 0.12 }, 0.5),
    stencil: (() => {
      const m = std('#1C140C', { rough: 0.95, flat: false, opacity: 0.8 });
      m.alphaMap = canvasTex(256, 192, drawStencil);
      m.alphaMap.colorSpace = THREE.NoColorSpace;
      m.depthWrite = false;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
      return m;
    })(),
    shelf: worked('#6E6A60', 0.42, 0.55, 1, { bare: '#C0B8A8', grime: 0.65, chips: 0.05 }),
    spareLens: mirrors(std('#B0A080', { rough: 0.16, flat: false, emissive: '#2A1C0C' }), 1.6),
    shadeIn: (() => { const m = basic('#FFD9A0'); m.side = THREE.BackSide; return m; })(),
    smokeGlass: mirrors(std('#4A4438', { rough: 0.08, metal: 0.15, flat: false }), 1.6),
    flexRed: mirrors(std('#6A3A2C', { rough: 0.45, flat: false }), 0.9),
    flexOchre: mirrors(std('#7A6440', { rough: 0.5, flat: false }), 0.9),
    flexSlate: mirrors(std('#4A5254', { rough: 0.45, flat: false }), 0.9),
    sand: basic('#D8B878'),
    rubber: mirrors(std('#1C1815', { rough: 0.5, flat: false }), 0.9),
    red: worked('#8A5244', 0.4, 0.2, 0.9, { grime: 0.5 }),
    ochre: worked('#8A6A34', 0.5, 0.15, 0.8, { grime: 0.6 }),
    slate: worked('#5A676A', 0.42, 0.35, 1, { grime: 0.6 }),
    chest: worked('#94503E', 0.34, 0.2, 1.2, { grime: 0.45, chips: 0.05, bare: '#B8AC98' }),
    wood: dressed(board, { metre: 0.8 }, { scale: 2, grime: 0.5, chips: 0, relief: 0.1 }, 0.5),
    cream: mirrors(std('#C8BC9C', { rough: 0.6, flat: false }), 0.6),
    tea: mirrors(std('#5A3216', { rough: 0.12, flat: false }), 1.2),
    banana: mirrors(std('#D0B040', { rough: 0.5, flat: false }), 0.6),
    red3d: basic('#D82020', { opacity: 0.8 }),
    cyan3d: basic('#20C8D8', { opacity: 0.8 }),
    amberGlass: mirrors(std('#8A5420', { rough: 0.1, metal: 0.1, flat: false }), 1.4),
    greenGlass: mirrors(std('#2E5C42', { rough: 0.1, metal: 0.1, flat: false }), 1.4),
    rope: std('#A08E68', { rough: 0.95, flat: false }),
    blanket: (() => {
      const m = std('#FFFFFF', { rough: 0.95, flat: false, side: THREE.DoubleSide });
      return Object.assign(m, sheet(128, 128, drawWool, 7, 6, 1.6));
    })(),
    leather: worked('#5C3A24', 0.5, 0, 0.8, { grime: 0.6, chips: 0 }),
    copperBright: mirrors(std('#E09060', { rough: 0.3, metal: 0.8, flat: false }), 1.2),
    tube: pane('#8CE8D0', 0.05, 0.6),
    peg: (() => {
      const m = painted(1024, 560, drawPegboard, { rough: 0.7 });
      const normal = plain ? null : relief(m.map.image, { strength: 1.6 });
      if (normal) m.normalMap = normal;
      m.color.set('#C8BCA8');
      return m;
    })(),
    print: painted(256, 168, drawBlueprint, { rough: 0.95 }),
    panelFace: painted(128, 80, (pen, w, h) => {
      pen.fillStyle = '#3A3A30';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 7; k += 1) {
        pen.fillStyle = ['#C83020', '#E0B030', '#30A060', '#D8D0B0'][k % 4];
        disc(pen, 14 + k * 16, h * 0.35, 5);
      }
      pen.fillStyle = '#D8D0B0';
      disc(pen, w * 0.3, h * 0.72, 12);
      disc(pen, w * 0.7, h * 0.72, 12);
    }),
    canvas: (() => {
      const material = std('#D8D0C0', { rough: 0.9, flat: false, side: THREE.DoubleSide });
      material.map = canvasTex(1024, 256, drawStripes);
      material.bumpMap = plain ? null : material.map;
      material.bumpScale = 0.4;
      return mirrors(material, 0.4);
    })(),
    boardFace: painted(256, 256, drawBoard),
  };
}

///////////////
// The level
///////////////

export function build({ zones, mats: shared }) {
  const room = zones.under;
  const mats = metals(shared);
  const look = looks();
  stairs(room, metals(shared), { ...look, ...rails(), beam: look.wellBeam });
  const pile = stack(room);
  const over = overhead(room, mats, pile, look);
  strutRoots(pile, look);
  const core = roots(room, mats, pile, look);
  const wires = cables(room, mats, pile, look);
  shell(room, mats, pile, look);
  bulkhead(room, mats, pile, look, { jit, bevelled, turned, worked, lamplit, plain, ROOM, TALL, PANELS }, shared);
  const bench = workbench(room, mats, pile, look);
  const chest = toolChest(room, mats, pile, look);
  const now = { value: 0 };
  spares(room, mats, pile, look, now);
  const bed = hammock(room, mats, pile, look);
  const board = creeper(room, mats, look);
  pile.done();
  const heartLight = new THREE.PointLight('#FFC060', 2.0, 10, 1);
  heartLight.position.y = UNDER + 0.7;
  room.add(heartLight);
  const work = hangingLamp(room, mats, look);
  const motes = dust(room);
  return { ready: firstDrawn(room), now, over, core, wires, bench, chest, bed, board, heartLight, work, motes, red: new THREE.Color('#FF2A1A') };
}

///////////////
// What can be worked
///////////////

export const controls = [
  { id: 'under-hammock', part: 'tardis-under-hammock', kind: 'swing', label: 'Hammock: give it a push', seconds: 4.5, move: (p, parts) => {
    parts.bed.push.rotation.x = 0.32 * Math.sin(p * Math.PI * 5) * (1 - p) ** 1.4;
  } },
  { id: 'under-lamp', part: 'tardis-under-lamp', kind: 'switch', label: 'Bench lamp', seconds: 0.6, move: (p, parts, state) => {
    const lamp = parts.bench.lamp;
    const lit = state.on ? 1 - p : p;
    lamp.light.intensity = lamp.full * lit;
    lamp.shine.material.opacity = 0.8 * lit;
    lamp.bulb.material.color.set('#FFF2D0').multiplyScalar(0.25 + 0.75 * lit);
    lamp.head.rotation.z = -0.12 * Math.sin(p * Math.PI);
  } },
  { id: 'under-detector', part: 'tardis-under-detector', kind: 'gadget', label: 'Timey-wimey detector', seconds: 2.4, move: (p, parts) => {
    const gadget = parts.bench.detector;
    gadget.timer.rotation.z = Math.PI * swing(Math.min(1, p * 2));
    gadget.needle.rotation.z = Math.sin(p * Math.PI * 9) * 0.9 * (1 - p);
    const ding = Math.max(0, Math.sin(p * Math.PI * 3)) * (1 - p);
    gadget.ding.material.opacity = ding;
    gadget.tipBulb.material.color.setRGB(0.42 + 0.58 * ding, 0.35 + 0.6 * ding, 0.25 + 0.4 * ding);
  } },
  { id: 'under-drawer', part: 'tardis-under-drawer', kind: 'drawer', label: 'Tool chest drawer', seconds: 0.7, move: (p, parts, state) => {
    parts.chest.slide.position.z = 0.36 * (state.on ? swing(p) : 1 - swing(p));
  } },
  { id: 'under-creeper', part: 'tardis-under-creeper', kind: 'creeper', label: "Mechanic's creeper", seconds: 1.6, move: (p, parts) => {
    parts.board.roll.position.z = 0.55 * Math.sin(p * Math.PI);
  } },
];

///////////////
// While aboard
///////////////

const DUSK = new THREE.Color('#A0743E');              // what is left of the console room's light, seen from below

// The crystals in the column rise and fall with the rotor above; the heart breathes and its
// rings turn, faster in flight; dust drifts; the dangling cables and the hanging lamp sway, more
// so in flight; each dangling cable is wired to a session of the space and lit by how it is,
// the working ones crackling; and the hanging lamp burns red while the cloister bell rings.
export function idle(t, parts, drive = {}) {
  if (!parts?.core) return;
  parts.now.value = t;
  parts.ready();
  const stir = Math.max(drive.flight ?? 0, Math.max(0, 1 - (drive.kick ?? Infinity) / 1.5) * 0.6);
  const shake = drive.shake ?? 0;
  const s = Math.sin(t * 1.25);
  const { core, wires, heartLight, work, motes } = parts;
  core.crystals.position.y = (0.06 + 0.1 * stir) * s;
  const beat = 0.5 + 0.5 * Math.sin(t * 2.2) * Math.sin(t * 2.2);
  core.core.scale.setScalar(1 + 0.08 * beat + 0.2 * stir);
  core.shell.scale.setScalar(1 + 0.12 * Math.sin(t * 1.1) + 0.3 * stir);
  core.halo.material.opacity = 0.65 + 0.25 * beat + 0.1 * stir;
  core.halo.scale.setScalar(2.4 * (1 + 0.1 * beat + 0.5 * stir));
  heartLight.intensity = 1.7 + 0.7 * beat + 3.0 * stir;
  const pace = 1 + 3 * stir;
  core.gyro[0].rotation.y = t * 0.5 * pace;
  core.gyro[1].rotation.x = t * 0.37 * pace;
  core.gyro[2].rotation.z = t * 0.29 * pace;
  for (const [i, cable] of wires.hung.entries()) {
    cable.pivot.rotation.x = 0.05 * Math.sin(t * 0.6 + cable.phase) + shake * 0.25 * Math.sin(t * 6.5 + i);
    cable.pivot.rotation.z = 0.04 * Math.sin(t * 0.47 + cable.phase * 1.7) + shake * 0.2 * Math.sin(t * 5.3 + i * 2);
  }
  wire(t, wires, drive, stir);
  const eye = (drive.feet?.y ?? UNDER) + PLAN.eye;     // the dusk over the stair lifts as a head comes up to it
  const { veil } = parts.over;
  const beneath = Math.min(1, Math.max(0, (CEIL - 0.4 - eye) / 0.4));
  veil.material.color.set('#FFFFFF').lerp(DUSK, beneath);
  veil.visible = beneath > 0;
  work.pivot.rotation.x = 0.03 * Math.sin(t * 0.9) + shake * 0.3 * Math.sin(t * 3.1);
  work.pivot.rotation.z = shake * 0.22 * Math.sin(t * 2.6 + 1);
  parts.bed.sway.rotation.x = shake * 0.18 * Math.sin(t * 1.9) + 0.015 * Math.sin(t * 0.4);
  if (drive.cloister) {
    const bell = toll(t);
    work.light.color.copy(work.color).lerp(parts.red, 0.4 + 0.6 * bell);
    work.light.intensity = work.full * (0.6 + 0.8 * bell);
    work.bulb.material.color.copy(work.white).lerp(parts.red, 0.5 + 0.5 * bell);
    work.halo.material.color.copy(work.warm).lerp(parts.red, 0.6 + 0.4 * bell);
  } else {
    work.light.color.copy(work.color);
    work.light.intensity = work.full;
    work.bulb.material.color.copy(work.white);
    work.halo.material.color.copy(work.warm);
  }
  const at = motes.points.geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const k = i * 3;
    at.array[k] = motes.home[k] + 0.25 * Math.sin(t * 0.13 + i * 1.7);
    at.array[k + 1] = motes.home[k + 1] + 0.3 * Math.sin(t * 0.09 + i * 2.3);
    at.array[k + 2] = motes.home[k + 2] + 0.25 * Math.cos(t * 0.11 + i * 0.9);
  }
  at.needsUpdate = true;
}
