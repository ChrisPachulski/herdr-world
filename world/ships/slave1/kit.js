// Slave I's own materials and the fittings its parts are built from, as the frames show them
// (refs/slave1/board.md): the outside's paint by part and its wear (large chipped patches, ochre
// stains, soot), the inside's dark gunmetal machinery with its orange lamp rows and small red
// lights, the cockpit's near-black pod and its round red instruments, the engines' white-orange
// burn, and the helpers every part gathers its small pieces with. The measurements are plan.js's.
import { THREE, std, text, canvasTex } from '../../../storyboard/rig.js';
import { palette, smoothed, wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const UP = new THREE.Vector3(0, 1, 0);

///////////////
// The palette
///////////////

// The outside, the green-and-red livery of Empire and The Book of Boba Fett, darker and duller
// than a fresh coat: the frames' reds and greens are weathered, never bright.
export const PAINT = {
  sage: '#5F6B52',                                  // the fuselage, sage to olive (01, 11, 12, 13)
  olive: '#4A5640',                                 // its darker green panels
  band: '#566A4A',                                  // the green band round the canopy (16)
  chip: '#8C8E86',                                  // large grey chipped patches, on both colours
  bone: '#B4B1A1',                                  // off-white chips
  maroon: '#5A2219',                                // the body: skirt and broad end, deep rust-maroon (01, 11, 15)
  oxblood: '#42170F',                               // its darkest panels and the rim
  ochre: '#7C6131',                                 // the ochre staining on it
  back: '#2E2924',                                  // the back face, near-black grey-brown (17, 18)
  soot: '#1E1B18',                                  // its soot round the exhausts
  wing: '#676962',                                  // the wings, grey (11, 12)
  rust: '#6A3F25',                                  // rust on them
  grille: '#2A2B28',                                // their darker grilles and slots
  gun: '#343735',                                   // the blasters and their ball mounts
  glass: '#11121A',                                 // the canopy's dark tint (11, 12, 14)
  sheen: '#4A4E7E',                                 // its purple-blue sheen
  tread: '#3C403D',                                 // the ramp's tread
  strut: '#BDBBB2',                                 // the white piston in the arch (01)
};

// The inside: dark blue-grey machinery and gunmetal through the doorway (07), and the cockpit's
// near-black pod (27-30).
export const INSIDE = {
  gunmetal: '#2B3137',                              // walls and frames
  machinery: '#343D47',                             // the machinery panels, dark blue-grey
  panel: '#22272D',                                 // console faces
  pod: '#141619',                                   // the cockpit's shell, near black
  rib: '#1F2225',                                   // its ribs and the arch's frame
  deck: '#353A3F',                                  // deck plate
  steel: '#3A3E42',                                 // ladder, rails, cage bars
  carbonite: '#5E666C',                             // the slab, gunmetal grey
  seat: '#252321',                                  // the seats' dark padding
  sleeve: '#76675A',                                // the tan sleeves on the seat posts (28, 29)
  harness: '#3A352F',                               // harness straps (30)
  bezel: '#2E3134',                                 // the round instruments' heavy bezels
};

// Lamps and lit faces: each shows its own colour, whatever lights the room.
export const LAMP = {
  orange: '#FF8A2E',                                // the lamp rows inside the doorway (07)
  red: '#FF2B1C',                                   // small red lights; the red instruments
  white: '#EEF1F4',                                 // the roof's lamp strips (27)
  key: '#F2F4EE',                                   // the white-lit key strip (33)
  display: '#FF3A22',                               // the tall red wall display (26, 31)
  yellow: '#FFD23A',                                // a gauge's crosshair (32)
  amber: '#FFA040',                                 // a gauge's target symbol (32)
  doorway: '#FFD9A6',                               // the lit doorway and the ramp's side strips (04-06)
};

// The engines' burn (17, 19, 20, 24, 25): white-hot at the core, orange in the bloom, large
// enough at full burn to hide the back face from afar. Cold, the throats are soot-dark.
export const ENGINE = {
  cold: '#2A2622',
  core: '#FFF3DC',
  hot: '#FFD08A',
  cool: '#ECF6FF',
  bloom: '#FF9A3C',
  wash: '#FFB76A',                                  // the glow thrown on the deck below as it lifts (03, 06)
};

// A lamp's lens, a lit key or a glowing exhaust: its own colour, whatever lights it.
export const lit = (colour) => new THREE.MeshBasicMaterial({ color: colour, fog: false });

///////////////
// Chance that is the same every time
///////////////

// A fixed scatter: the same number every time for the same a and b.
export const hash = (a, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// Smooth value noise; `period` makes it wrap.
export function noise(a, b, period = 1e6) {
  const ia = Math.floor(a);
  const ib = Math.floor(b);
  const sa = (a - ia) * (a - ia) * (3 - 2 * (a - ia));
  const sb = (b - ib) * (b - ib) * (3 - 2 * (b - ib));
  const wrap = (k) => ((k % period) + period) % period;
  const row = (j) => hash(wrap(ia), j) * (1 - sa) + hash(wrap(ia + 1), j) * sa;
  return row(ib) * (1 - sb) + row(ib + 1) * sb;
}

// A tired lamp's level at time t: steady, then now and then a short stutter, once in each 30 s
// slot at a time the hash picks. The same t and seed always give the same level.
export function flicker(t, seed) {
  const slot = Math.floor(t / 30);
  const age = t - (slot * 30 + 4 + 22 * hash(seed, slot));
  if (age < 0 || age > 0.45) return 1;
  return hash(seed + 7, Math.floor(age * 24)) < 0.5 ? 0.35 : 1;
}

///////////////
// Wear, drawn on canvas
///////////////

// An irregular chip: a jagged blob about (x, y), `r` across at most, its edge broken in `n` steps.
function chip(pen, x, y, r, seed, n = 16) {
  pen.beginPath();
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * TAU;
    const reach = r * (0.45 + 0.55 * hash(seed, k)) * (k % 2 ? 1 : 0.8);
    const [px, py] = [x + Math.cos(a) * reach * (1 + 0.5 * hash(seed, 40)), y + Math.sin(a) * reach];
    if (k === 0) pen.moveTo(px, py);
    else pen.lineTo(px, py);
  }
  pen.closePath();
  pen.fill();
}

// Exposed primer with broken edges and scattered flakes.
function patch(pen, x, y, r, seed) {
  for (let k = 0; k < 5; k += 1) {
    const a = TAU * hash(seed, k);
    const off = r * 0.45 * hash(seed, k + 10);
    chip(pen, x + Math.cos(a) * off, y + Math.sin(a) * off * 0.7, r * (0.2 + 0.33 * hash(seed, k + 20)), seed + k * 17);
  }
  for (let k = 0; k < 22; k += 1) {
    const a = TAU * hash(seed, k + 50);
    const d = r * (0.25 + 0.8 * hash(seed, k + 60));
    chip(pen, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, r * (0.02 + 0.14 * hash(seed, k + 70) ** 2), seed * 7 + k, 8);
  }
}

// A painted skin worn as the frames show it, as a tile to be mapped in metres: a mostly plain base
// coat, a few faint panel seams, irregular hard-edged worn areas showing the grey primer
// and the off-white under it (`patches` of them), grime run one way down the tile (top to bottom)
// and soot from the bottom edge. `o` gives { base, panel, chips: [colours], stain, soot (0 to 1),
// patches, seed, px, size, panels, flecks }: `size` is how many metres the tile covers, `px` its
// pixels; panels false leaves out the drawn panel seams and their edge chips (a hull whose seams are
// modelled), `flecks` is how many specks. Everything drawn near an edge is drawn again across it, so
// the tile has no seams.
const worn = new Map();
export function wornPaint(o) {
  const key = JSON.stringify(o);
  if (worn.has(key)) return worn.get(key);
  const { base, panel = base, chips = [PAINT.chip, PAINT.bone], stain = null, streaks = 5, soot = 0, patches = 4, seed = 1, px = 1024, size = 8, wear = 1, surface = false, panels = true, flecks = 2600 } = o;
  const map = canvasTex(px, px, (pen, w, h) => {
    const m = w / size;                             // pixels a metre
    const wrap = (draw) => {
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        pen.save();
        pen.translate(dx, dy);
        draw();
        pen.restore();
      }
    };
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    // Machined seams, edge abrasion and fasteners share the same positions in the paint and relief.
    for (let i = 0; panels && i < size * 0.9; i += 1) {
      const pw = m * (1.2 + 2.4 * hash(seed + i, 1));
      const ph = m * (0.8 + 1.6 * hash(seed + i, 2));
      const x = w * hash(seed + i, 3);
      const y = h * hash(seed + i, 4);
      wrap(() => {
        if (hash(seed + i, 5) < 0.5) {
          pen.fillStyle = panel;
          pen.globalAlpha = 0.1 + 0.1 * hash(seed + i, 6);
          pen.fillRect(x, y, pw, ph);
        }
        pen.globalAlpha = 0.48;
        pen.strokeStyle = surface ? '#292929' : '#292820';
        pen.lineWidth = Math.max(1, m * 0.012);
        pen.strokeRect(x, y, pw, ph);
        for (let j = 0; j < 32; j += 1) {
          const n = seed + i * 79 + j;
          const offset = m * (hash(n, 33) - 0.5) * 0.095;
          const along = hash(n, 34);
          const scuff = m * (0.019 + hash(n, 35) ** 3 * 0.18 * wear);
          const vertical = j % 4 < 2;
          pen.fillStyle = chips[j % chips.length] ?? chips[0];
          pen.globalAlpha = 0.36 + 0.58 * hash(n, 36);
          const px = x + (vertical ? (j % 2) * pw + offset : along * pw);
          const py = y + (vertical ? along * ph : (j % 2) * ph + offset);
          chip(pen, px, py, scuff, i * 47 + j, 8);
        }
        for (const [a, b] of [[0.045, 0.064], [0.955, 0.064], [0.045, 0.936], [0.955, 0.936]]) {
          const bx = x + pw * a;
          const by = y + ph * b;
          pen.globalAlpha = 0.68;
          pen.fillStyle = chips[0];
          chip(pen, bx + 1, by + 1, m * 0.027, seed + i * 31 + a * 10, 8);
          pen.fillStyle = '#242623';
          pen.fillRect(bx - 1, by - 1, 2, 2);
        }
      });
    }
    // Grime: soft streaks run down from the seams.
    if (stain) {
      for (let i = 0; i < size * streaks; i += 1) {
        const x = w * hash(seed + i, 21);
        const y = h * hash(seed + i, 22);
        const long = m * (0.5 + 2.0 * hash(seed + i, 23) ** 2);
        const wide = m * (0.08 + 0.4 * hash(seed + i, 25));
        wrap(() => {
          const g = pen.createLinearGradient(0, y, 0, y + long);
          g.addColorStop(0, stain);
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          pen.fillStyle = g;
          pen.globalAlpha = 0.12 + 0.2 * hash(seed + i, 24);
          pen.fillRect(x, y, wide, long);
        });
      }
    }
    // The worn areas: flakes and large patches where the primer and undercoat show.
    for (let i = 0; i < patches; i += 1) {
      const r = m * (0.48 + 0.84 * hash(seed + i, 12)) * wear;
      const x = w * hash(seed + i, 13);
      const y = h * hash(seed + i, 14);
      wrap(() => {
        pen.fillStyle = chips[0];
        pen.globalAlpha = 0.44 + 0.2 * hash(seed + i, 16);
        patch(pen, x, y, r, seed * 31 + i);
        if (chips[1] && hash(seed + i, 15) < 0.5) {
          pen.fillStyle = chips[1];
          pen.globalAlpha = 0.39;
          patch(pen, x + r * 0.12, y - r * 0.08, r * 0.4, seed * 37 + i);
        }
      });
    }
    pen.globalAlpha = 1;
    for (let i = 0; i < flecks; i += 1) {
      pen.fillStyle = i % 2 ? 'rgba(193,182,164,0.09)' : 'rgba(5,10,14,0.16)';
      const fleck = 1 + 2.4 * hash(i, seed + 63);
      pen.fillRect(w * hash(i, seed + 51), h * hash(i, seed + 52), fleck, fleck * 0.6);
    }
    // Soot from the bottom edge up.
    if (soot > 0) {
      const g = pen.createLinearGradient(0, h, 0, h * (1 - 0.7 * soot));
      g.addColorStop(0, PAINT.soot);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      pen.fillStyle = g;
      pen.globalAlpha = 0.6;
      pen.fillRect(0, 0, w, h);
      pen.globalAlpha = 1;
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  worn.set(key, map);
  return map;
}


// The paint of each part of the outside, as a material whose map is its worn tile, mapped in
// metres (mesh() below, or the uvs a part gives in metres). Made once and shared.
export const LIVERIES = {
  boba: { sage: PAINT.sage, olive: PAINT.olive, band: PAINT.band, housing: '#5C6656', body: PAINT.maroon, rim: PAINT.oxblood, wing: PAINT.wing, tip: '#9A793A', cover: '#71684D' },
  jango: { sage: '#666F75', olive: '#444E5D', band: '#394B60', housing: '#515D69', body: '#586372', rim: '#323D4F', wing: '#6C7076', tip: '#A98B49', cover: '#B59338' },
};

const skinSets = new Map();
// model: the skins for the Blender hull (hull.js), whose seams are modelled: no drawn panel seams or
// their chips, few specks, and fewer, larger worn areas, as the hard-edged ones of frames 01 and 36.
export function hullSkins(livery = 'boba', { model = false } = {}) {
  const coat = livery === 'jango' ? 'jango' : 'boba';
  const key = coat + (model ? ':model' : '');
  if (skinSets.has(key)) return skinSets.get(key);
  const paint = LIVERIES[coat];
  const painted = (given, rough = 0.85, metal = 0.05, relief = false) => {
    const o = model ? { ...given, panels: false, flecks: 300, patches: Math.max(2, Math.round((given.patches ?? 4) * 0.6)), wear: (given.wear ?? 1) * 1.7 } : given;
    const material = std('#FFFFFF', { rough, metal, flat: false });
    material.map = wornPaint(o);
    if (relief) {
      const surface = wornPaint({ ...o, base: '#DEDEDE', panel: '#C7C7C7', chips: ['#5A5A5A', '#969696'], stain: null, surface: true, px: 512 });
      surface.colorSpace = THREE.NoColorSpace;
      material.bumpMap = surface;
      material.bumpScale = 0.024;
      material.roughnessMap = surface;
      material.roughness = 1;
    }
    material.userData.metres = o.size;
    return material;
  };
  const skins = {
    fuselage: painted({ base: paint.sage, panel: paint.olive, chips: ['#9A9583', '#B3AA92'], stain: 'rgba(60, 52, 36, 0.9)', patches: 8, wear: 0.65, seed: 3, size: 8 }, 0.85, 0.09, true),
    band: painted({ base: paint.band, panel: paint.olive, chips: [PAINT.chip], patches: 2, seed: 5, size: 4 }),
    housing: painted({ base: paint.housing, panel: paint.olive, chips: ['#8E8A7C', '#A69B81'], stain: 'rgba(40, 36, 30, 0.9)', patches: 4, wear: 0.48, seed: 6, size: 4 }, 0.84, 0.13, true),
    body: painted({ base: paint.body, panel: paint.rim, chips: ['#88817A', '#AB967C'], stain: 'rgba(124, 97, 49, 0.9)', patches: 9, wear: 0.69, seed: 7, size: 8 }, 0.87, 0.07, true),
    rim: painted({ base: paint.rim, panel: paint.body, chips: [PAINT.chip], patches: 2, seed: 9, size: 4 }, 0.8, 0.15),
    back: painted({ base: PAINT.back, panel: '#3A352E', chips: ['#5E584E'], stain: 'rgba(20, 18, 15, 0.9)', soot: 0.5, patches: 1, seed: 11, size: 4 }, 0.9, 0.1),
    wing: painted({ base: paint.wing, panel: '#5A5C56', chips: ['#7E7A6E', PAINT.rust], stain: 'rgba(106, 63, 37, 0.9)', patches: 2, seed: 13, size: 4 }, 0.8, 0.2),
    tip: std(paint.tip, { rough: 0.86, metal: 0.15 }),
    cover: painted({ base: paint.cover, panel: paint.rim, chips: [PAINT.chip, PAINT.bone], patches: 4, wear: 0.46, seed: 17, size: 2 }),
    tread: painted({ base: PAINT.tread, panel: '#353836', chips: ['#5A5C58'], seed: 15, size: 2 }, 0.85, 0.3),
    dark: std('#2A2C29', { rough: 0.6, metal: 0.4 }),
    gun: std(PAINT.gun, { rough: 0.45, metal: 0.6 }),
    grille: std(PAINT.grille, { rough: 0.7, metal: 0.3 }),
    strut: std(PAINT.strut, { rough: 0.5, metal: 0.3 }),
    glass: std(PAINT.glass, { rough: 0.12, metal: 0.85, flat: false, emissive: PAINT.sheen, ei: 0.12 }),
  };
  const access = std('#FFFFFF', { rough: 0.82, metal: 0.16, flat: false });
  access.map = canvasTex(256, 192, (pen, w, h) => {
    pen.fillStyle = new THREE.Color(paint.olive).lerp(new THREE.Color(paint.sage), 0.52).getStyle();
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#272721';
    pen.strokeRect(1, 1, w - 2, h - 2);
    for (let j = 0; j < 76; j += 1) {
      const at = hash(j, 65);
      const inset = 1 + 13 * hash(j, 67) ** 3;
      const edge = j % 4;
      pen.fillStyle = j % 3 === 0 ? '#AA9D84' : '#827F73';
      pen.globalAlpha = 0.26 + 0.5 * hash(j, 71);
      chip(pen, edge < 2 ? at * w : edge === 2 ? inset : w - inset,
        edge < 2 ? edge === 0 ? inset : h - inset : at * h, 2 + 6 * hash(j, 69) ** 2, j + 94, 8);
    }
    pen.globalAlpha = 1;
    for (const x of [11, w - 11]) for (const y of [10, h - 10]) {
      pen.fillStyle = '#777569';
      pen.fillRect(x - 3, y - 3, 6, 6);
      pen.fillStyle = '#31332E';
      pen.fillRect(x - 2, y - 1, 4, 2);
    }
  });
  skins.access = access;
  skins.back.emissive.set('#7D6E5F');
  skins.back.emissiveMap = skins.back.map;
  skins.back.emissiveIntensity = 0.25;
  for (const skin of Object.values(skins)) skin.userData.outside = true;   // mesh() leaves the hull's paint as it is
  skinSets.set(key, skins);
  return skins;
}

///////////////
// The inside, drawn on canvas
///////////////

// A wall of machinery as the doorway shows it (07): dark blue-grey boxes of every size proud of a
// darker back, louvres and pipes, a row of orange lamps and a few small red lights. One tile, a
// metre and a half square; `seed` varies it.
export function machinery(pen, w, h, seed = 1) {
  pen.fillStyle = '#1E242A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) {
    const bw = w * (0.12 + 0.34 * hash(seed + i, 1));
    const bh = h * (0.08 + 0.3 * hash(seed + i, 2));
    const x = (w - bw) * hash(seed + i, 3);
    const y = (h - bh) * hash(seed + i, 4);
    const tone = 0.8 + 0.4 * hash(seed + i, 5);
    pen.fillStyle = `rgb(${Math.round(52 * tone)}, ${Math.round(61 * tone)}, ${Math.round(71 * tone)})`;
    pen.fillRect(x, y, bw, bh);
    pen.fillStyle = 'rgba(150, 165, 180, 0.18)';
    pen.fillRect(x, y, bw, 2);
    pen.fillStyle = 'rgba(0, 0, 0, 0.45)';
    pen.fillRect(x, y + bh - 2, bw, 2);
    if (hash(seed + i, 6) < 0.35) {
      pen.fillStyle = 'rgba(10, 12, 14, 0.8)';
      for (let k = 0; k < 6; k += 1) pen.fillRect(x + bw * 0.1, y + bh * (0.15 + k * 0.13), bw * 0.8, bh * 0.05);
    }
  }
  pen.strokeStyle = 'rgba(90, 98, 106, 0.7)';
  pen.lineWidth = h * 0.012;
  for (const y of [0.18, 0.82]) {
    pen.beginPath();
    pen.moveTo(0, h * y);
    pen.lineTo(w, h * y);
    pen.stroke();
  }
  // The orange lamp row, and the small red lights.
  pen.fillStyle = '#20150C';
  pen.fillRect(w * 0.1, h * 0.36, w * 0.5, h * 0.06);
  for (let k = 0; k < 10; k += 1) {
    pen.fillStyle = LAMP.orange;
    pen.fillRect(w * (0.115 + k * 0.048), h * 0.372, w * 0.03, h * 0.036);
  }
  for (let k = 0; k < 5; k += 1) {
    pen.fillStyle = LAMP.red;
    pen.beginPath();
    pen.arc(w * (0.68 + 0.05 * (k % 3)), h * (0.3 + 0.12 * k), w * 0.009, 0, TAU);
    pen.fill();
  }
}

// A round red instrument (32, 34): a heavy dark bezel, red glass darker toward its rim, ticks,
// and a symbol: 'cross' (a yellow crosshair), 'target' (an orange target), 'sweep', or none.
export function redGauge(pen, cx, cy, r, symbol = '', level = 0.6) {
  pen.fillStyle = INSIDE.bezel;
  pen.beginPath();
  pen.arc(cx, cy, r * 1.22, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#4A4E52';
  pen.lineWidth = r * 0.06;
  pen.beginPath();
  pen.arc(cx, cy, r * 1.16, 0, TAU);
  pen.stroke();
  const glass = pen.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
  glass.addColorStop(0, '#FF5A3A');
  glass.addColorStop(0.55, '#D21E10');
  glass.addColorStop(1, '#5A0805');
  pen.fillStyle = glass;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = 'rgba(40, 0, 0, 0.75)';
  pen.lineWidth = r * 0.035;
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * TAU;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    pen.lineTo(cx + Math.cos(a) * r * (k % 6 ? 0.94 : 0.78), cy + Math.sin(a) * r * (k % 6 ? 0.94 : 0.78));
    pen.stroke();
  }
  if (symbol === 'cross') {
    pen.strokeStyle = LAMP.yellow;
    pen.lineWidth = r * 0.07;
    pen.beginPath();
    pen.moveTo(cx - r * 0.5, cy);
    pen.lineTo(cx + r * 0.5, cy);
    pen.moveTo(cx, cy - r * 0.5);
    pen.lineTo(cx, cy + r * 0.5);
    pen.stroke();
    pen.beginPath();
    pen.arc(cx, cy, r * 0.22, 0, TAU);
    pen.stroke();
  } else if (symbol === 'target') {
    pen.strokeStyle = LAMP.amber;
    pen.lineWidth = r * 0.08;
    for (const k of [0.25, 0.5]) {
      pen.beginPath();
      pen.arc(cx, cy, r * k, 0, TAU);
      pen.stroke();
    }
    pen.fillStyle = LAMP.amber;
    pen.fillRect(cx - r * 0.06, cy - r * 0.06, r * 0.12, r * 0.12);
  } else if (symbol === 'sweep') {
    pen.strokeStyle = '#FFD0C0';
    pen.lineWidth = r * 0.05;
    const a = -Math.PI / 2 + level * TAU;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
    pen.stroke();
  }
}

// A red bar readout (32, 34): a dark slot with a row of red segments lit to `level`.
export function barReadout(pen, x, y, w, h, level = 0.7, segments = 16) {
  pen.fillStyle = '#0B0505';
  pen.fillRect(x, y, w, h);
  const gap = w * 0.01;
  const each = (w - gap * (segments + 1)) / segments;
  for (let k = 0; k < segments; k += 1) {
    pen.fillStyle = k / segments < level ? LAMP.red : '#3A0B07';
    pen.fillRect(x + gap + k * (each + gap), y + h * 0.18, each, h * 0.64);
  }
}

// The large round red targeting scope (34): range rings, a grid, a centre mark, and contacts at
// [x, y] (each -1 to 1) drawn as bright red blots; `label` in small red type under it.
export function redScope(pen, cx, cy, r, contacts = [], label = '') {
  redGauge(pen, cx, cy, r);
  pen.strokeStyle = 'rgba(255, 150, 130, 0.55)';
  pen.lineWidth = r * 0.012;
  for (const k of [0.33, 0.66]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  for (let k = -3; k <= 3; k += 1) {
    pen.beginPath();
    pen.moveTo(cx + (k * r) / 4, cy - r * 0.9);
    pen.lineTo(cx + (k * r) / 4, cy + r * 0.9);
    pen.stroke();
  }
  for (const [x, y] of contacts) {
    pen.fillStyle = '#FFB09A';
    pen.beginPath();
    pen.arc(cx + x * r * 0.85, cy + y * r * 0.85, r * 0.05, 0, TAU);
    pen.fill();
  }
  if (label) text(pen, label, cx, cy + r * 1.42, { font: `600 ${Math.round(r * 0.16)}px ${FACE}`, color: LAMP.red, align: 'center', track: '2px' });
}

// A map laid in room metres: a canvas `px` square drawn by `draw`, one tile every `tile` metres.
function metres(draw, px, tile) {
  const map = canvasTex(px, px, draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(1 / tile);
  return map;
}

// Deck plate: scuffed dark gunmetal, a seam round each plate. Its diamonds are the photographed set's.
function tread(pen, w, h) {
  pen.fillStyle = '#42484D';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(10, 12, 14, 0.8)';
  pen.lineWidth = 3;
  pen.strokeRect(1, 1, w - 2, h - 2);
  for (let i = 0; i < 300; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(15, 17, 19, 0.3)' : 'rgba(150, 158, 166, 0.2)';
    pen.fillRect(w * hash(i, 71), h * hash(i, 72), 2 + 10 * hash(i, 73), 2);
  }
}

// The faint frost of carbonite: a fine grain, brighter in drifts.
function frost(pen, w, h) {
  pen.fillStyle = '#B9C2CA';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(70, 80, 92, 0.25)' : 'rgba(235, 242, 250, 0.3)';
    pen.fillRect(w * hash(i, 51), h * hash(i, 52), 1 + 3 * hash(i, 53), 1 + 3 * hash(i, 54));
  }
}

// What the inside is made of close to: a photographed set (storyboard/wear/sets) laid over the colour
// each surface has, under a hard-used ship's grime, and a dim cool fill for the light the dark walls
// throw back.
palette('slave1', {
  sky: new THREE.Color('#AABDCF').multiplyScalar(0.16),
  ground: new THREE.Color('#5A5048').multiplyScalar(0.16),
  ahead: new THREE.Color('#000000'),
});
const WORN = { ship: 'slave1', room: 'room', ahead: 0, dirt: '#2A231C', scale: 1.3, grime: 0.3, chips: 0, relief: 0.15, spread: 0.2, contrast: 1.2, mirror: 0.2, bare: '#8A8A86' };
const FINISH = {
  plate: { set: 'plate', setScale: 0.5, setStrength: [0.7, 1.1, 0.8], mirror: 0.3 },               // diamond deck plate
  paint: { set: 'steel', setScale: 1.1, setStrength: [0.45, 0.9, 0.8], chips: 0.004 },             // gunmetal under old paint
  enamel: { set: 'plastic', setScale: 0.5, setStrength: [1, 1.8, 1.2] },                           // moulded faces
  metal: { set: 'metal', setScale: 0.35, setStrength: [0.8, 1.3, 1], mirror: 0.5 },                // machined, brushed
  steel: { set: 'steel', setScale: 0.6, setStrength: [0.7, 1.1, 1], mirror: 0.45, chips: 0.006 },  // bare and handled
  leather: { set: 'leather', setScale: 0.4, setStrength: [0.7, 2.4, 1.3], mirror: 0.25 },
  cloth: { set: 'canvas', setScale: 0.25, setStrength: [0.7, 1.6, 0.6], mirror: 0 },
  chipped: { set: 'painted', setScale: 0.8, setStrength: [0.2, 0.9, 0.8], chips: 0.01 },           // warning paint
};
function finished(material, finish) {
  material.flatShading = false;                     // its parts carry normals of their own, eased at the edges
  return wear(material, { ...WORN, ...FINISH[finish] });
}

// A room's own material, finished as what it says it is made of: cloth is the roughest, bare metal
// shines, plate under paint a little, and the rest is moulded. One worn already, a see-through or
// self-lit one and the hull's paint are left as they are.
function finish(material) {
  if (!material.isMeshStandardMaterial || material.transparent || material.userData.wearWith || material.userData.outside) return;
  const { roughness, metalness } = material;
  finished(material, roughness >= 0.9 ? 'cloth' : metalness >= 0.4 ? 'metal' : metalness >= 0.2 ? 'paint' : 'enamel');
}

// How far two flat faces may turn from each other, in radians, and still be drawn as one curve: the
// faces of an arch or of a drum of ten sides or more.
const CURVE = 0.64;

// Smooth normals where flat faces stand for a curve. A piece given normals of its own keeps them.
function curved(geometry) {
  const given = geometry.attributes.normal.array.slice();
  smoothed(geometry, CURVE);
  const made = geometry.attributes.normal.array;
  for (let i = 0; i < given.length; i += 9) {
    const flat = [3, 4, 5, 6, 7, 8].every((k) => Math.abs(given[i + k] - given[i + (k % 3)]) < 1e-5);
    if (!flat) made.set(given.subarray(i, i + 9), i);
  }
}

// Every surface inside, made once and shared by the hold and the cockpit. Those flagged `metres`
// are mapped in room metres by mesh(), whatever their uvs.
let inside = null;
export function surfaces() {
  if (inside) return inside;
  const deck = std('#FFFFFF', { rough: 0.85, metal: 0.35 });
  deck.map = metres(tread, 256, 0.8);
  deck.userData.metres = true;
  const machine = std('#FFFFFF', { rough: 0.7, metal: 0.35 });
  machine.map = metres((pen, w, h) => machinery(pen, w, h, 3), 512, 1.5);
  machine.userData.metres = true;
  const carbonite = std(INSIDE.carbonite, { rough: 0.55, metal: 0.15, flat: false });
  carbonite.map = metres(frost, 128, 0.5);
  carbonite.userData.metres = true;
  inside = {
    deck: finished(deck, 'plate'),                                // deck plate, worn tread
    machinery: finished(machine, 'paint'),                        // the machinery walls, drawn (07)
    gunmetal: finished(std(INSIDE.gunmetal, { rough: 0.6, metal: 0.45 }), 'paint'),  // frames, ribs, bulkheads
    pod: finished(std(INSIDE.pod, { rough: 0.75, metal: 0.2 }), 'enamel'),  // the cockpit's shell, near black
    rib: finished(std(INSIDE.rib, { rough: 0.6, metal: 0.35 }), 'paint'),  // its ribs and the arch's frame
    panel: finished(std(INSIDE.panel, { rough: 0.7, metal: 0.25 }), 'enamel'),  // console faces
    bezel: finished(std(INSIDE.bezel, { rough: 0.4, metal: 0.6 }), 'metal'),  // round instruments' bezels
    steel: finished(std(INSIDE.steel, { rough: 0.5, metal: 0.55 }), 'steel'),  // ladder, rails, cage bars
    carbonite: finished(carbonite, 'metal'),                      // the slab: gunmetal, frosted
    seat: finished(std(INSIDE.seat, { rough: 0.9, flat: false }), 'leather'),  // the seats' padding
    sleeve: finished(std(INSIDE.sleeve, { rough: 0.7 }), 'cloth'),  // tan sleeves on the seat posts
    harness: finished(std(INSIDE.harness, { rough: 0.95 }), 'cloth'),  // harness straps
    red: finished(std('#6E1E14', { rough: 0.6 }), 'chipped'),  // warning paint
  };
  return inside;
}

///////////////
// Many small parts made into one mesh for each material
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function bin() {
  return { position: [], normal: [], uv: [] };
}

// One flat piece through four corners, turned to face `facing`; normals per corner if given, for
// a surface that curves on.
export function quad(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], normals = null) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals ? normals[k] : dot(n, facing) >= 0 ? n : [-n[0], -n[1], -n[2]]));
    into.uv.push(...uvs[k]);
  }
}

// How far a box's edges are eased: up to 2 cm, less on a slim one; the thinnest plates stay square,
// and an edge eased by `twice` or more is turned in two faces.
const EASED = { most: 0.02, share: 0.36, least: 0.007, twice: 0.014 };

// The point of an eased edge half way round from p to q, which lie on the two faces it joins: the
// arc bulges out past the middle of the straight line between them, by (sqrt(2) - 1) / 2 of `r` each way.
function between(p, q, r) {
  const bulge = r * (Math.SQRT1_2 - 0.5);
  return p.map((x, d) => (x + q[d]) / 2 + (Math.abs(x - q[d]) > 1e-9 ? Math.sign(x + q[d]) * bulge : 0));
}

// The three pairs of faces of a box, each its own axis and the two its uvs run along, for the far
// face and for the near one.
const FACES = [
  { name: 'u', far: [1, 2], near: [2, 1] },
  { name: 'v', far: [2, 0], near: [0, 2] },
  { name: 'w', far: [0, 1], near: [1, 0] },
];

// A box about `c` with its three axes, half sizes along them, and which faces to leave off
// ('+u', '-u', '+v', '-v', '+w', '-w'). Its edges are eased within that size: a narrow face along
// each, its normals turning from the one side's to the other's, so a lamp rolls round it. An edge
// beside a face left off stays square, so the box still meets what it stands against.
export function block(into, c, axes, half, skip = []) {
  const frame = axes.map(unit);
  const least = Math.min(...half);
  const r = least < EASED.least ? 0 : Math.min(EASED.most, least * EASED.share);
  const drawn = (axis, side) => !skip.includes((side > 0 ? '+' : '-') + FACES[axis].name);
  const world = (p) => [0, 1, 2].map((d) => c[d] + p[0] * frame[0][d] + p[1] * frame[1][d] + p[2] * frame[2][d]);
  const facing = (axis, side) => frame[axis].map((x) => side * x);
  // The corner at `sides` as the face across `axis` has it: drawn in from each edge that is eased.
  const corner = (axis, sides) => sides.map((side, d) => side * (half[d] - (d !== axis && drawn(axis, sides[axis]) && drawn(d, side) ? r : 0)));
  const uvOn = (axis, side, p) => FACES[axis][side > 0 ? 'far' : 'near'].map((d) => 0.5 + p[d] / (2 * half[d]));
  const put = (points, out, uvs, normals) => quad(into, points.map(world), out, uvs, normals);
  for (let axis = 0; axis < 3; axis += 1) {
    for (const side of [-1, 1]) {
      if (!drawn(axis, side)) continue;
      const [s, t] = FACES[axis][side > 0 ? 'far' : 'near'];
      const points = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
        const sides = [0, 0, 0];
        sides[axis] = side;
        sides[s] = i;
        sides[t] = j;
        return corner(axis, sides);
      });
      put(points, facing(axis, side), points.map((p) => uvOn(axis, side, p)));
    }
  }
  if (!r) return;
  // The eased edges, each between two faces and along the third axis.
  for (let along = 0; along < 3; along += 1) {
    const [a, b] = [(along + 1) % 3, (along + 2) % 3];
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      if (!drawn(a, i) || !drawn(b, j)) continue;
      const at = (axis, k) => {
        const sides = [0, 0, 0];
        sides[a] = i;
        sides[b] = j;
        sides[along] = k;
        return corner(axis, sides);
      };
      const points = [at(a, -1), at(a, 1), at(b, 1), at(b, -1)];
      const [na, nb] = [facing(a, i), facing(b, j)];
      const out = unit([0, 1, 2].map((d) => na[d] + nb[d]));
      if (r < EASED.twice) {
        put(points, out, points.map((p) => uvOn(a, i, p)), [na, na, nb, nb]);
        continue;
      }
      const [m, n] = [-1, 1].map((k) => between(at(a, k), at(b, k), r));
      const [first, second] = [[points[0], points[1], n, m], [m, n, points[2], points[3]]];
      put(first, out, first.map((p) => uvOn(a, i, p)), [na, na, out, out]);
      put(second, out, second.map((p) => uvOn(b, j, p)), [out, out, nb, nb]);
    }
  }
  // And the corners where three of them meet.
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    const sides = [i, j, k];
    if (!sides.every((side, axis) => drawn(axis, side))) continue;
    const points = sides.map((_, axis) => corner(axis, sides));
    const normals = sides.map((side, axis) => facing(axis, side));
    const [p, q, s] = points.map(world);
    const turned = dot(cross(sub(q, p), sub(s, p)), unit([0, 1, 2].map((d) => normals[0][d] + normals[1][d] + normals[2][d]))) < 0;
    if (r >= EASED.twice) {
      // The middles of its three sides, 3 to 5, each a corner of the edge it ends.
      for (const [f, g] of [[0, 1], [1, 2], [2, 0]]) {
        points.push(between(points[f], points[g], r));
        normals.push(unit([0, 1, 2].map((d) => normals[f][d] + normals[g][d])));
      }
    }
    for (const piece of points.length > 3 ? [[0, 3, 5], [3, 1, 4], [5, 4, 2], [3, 4, 5]] : [[0, 1, 2]]) {
      for (const n of turned ? [piece[0], piece[2], piece[1]] : piece) {
        into.position.push(...world(points[n]));
        into.normal.push(...normals[n]);
        into.uv.push(...uvOn(0, i, points[n]));
      }
    }
  }
}

// An upright box, the commonest part: its middle [x, y, z] and its full size [w, h, d].
export const cube = (into, [x, y, z], [w, h, d], skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A round bar from a to b, with `sides` faces; a bar thicker than a finger that asks for five to
// eight is given twice as many, so its outline is round.
export function bar(into, a, b, radius, asked = 6) {
  const sides = radius >= 0.015 && asked > 4 && asked <= 8 ? asked * 2 : asked;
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
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A row of `n` small lamps from a to b, each `size` across and `deep` proud, facing `facing`:
// the orange rows inside the doorway (07), the ramp's side strips (04, 05), the key strip (33).
export function lampRow(into, a, b, n, size, facing, deep = 0.02) {
  const along = unit(sub(b, a));
  const out = unit(facing);
  const across = unit(cross(out, along));
  for (let k = 0; k < n; k += 1) {
    const t = n === 1 ? 0.5 : k / (n - 1);
    const c = [0, 1, 2].map((d) => a[d] + (b[d] - a[d]) * t + out[d] * deep / 2);
    block(into, c, [along, across, out], [size / 2, size / 2, deep / 2], ['-w']);
  }
}

// What was gathered into `into`, as one mesh of `material` added to `parent`, named `name`. A
// material flagged `metres` is mapped in metres, each face on the plane it most nearly lies in,
// so a tile is the same size on a long plate and a short one. Inside the ship its curves are
// smoothed and its material finished (finish).
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  let uv = into.uv;
  if (material.userData?.metres) {
    const tile = material.userData.metres === true ? 1 : material.userData.metres;
    uv = [];
    // One projection for each triangle, chosen by its own facing, so a tile never stretches across
    // a triangle whose corners lean different ways.
    const P = into.position;
    for (let i = 0; i < P.length; i += 9) {
      const a = [P[i], P[i + 1], P[i + 2]];
      const n = cross(sub([P[i + 3], P[i + 4], P[i + 5]], a), sub([P[i + 6], P[i + 7], P[i + 8]], a)).map(Math.abs);
      for (let v = i; v < i + 9 && v < P.length; v += 3) {
        const [x, y, z] = [P[v], P[v + 1], P[v + 2]];
        if (n[1] >= n[0] && n[1] >= n[2]) uv.push(x / tile, z / tile);
        else if (n[0] >= n[2]) uv.push(z / tile, y / tile);
        else uv.push(x / tile, y / tile);
      }
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  if (material.isMeshStandardMaterial && !material.userData.outside) {
    curved(geometry);
    finish(material);
  }
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}
