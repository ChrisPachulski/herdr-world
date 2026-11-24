// The Mule's own materials and the fittings more than one file of it uses: the paint and the
// palette, the weathering decals, tubes and trusses, stencils and hazard stripes, lamps, ladders,
// hatch frames, racks, strap nets, the crew seat, the gauges drawn on its panels, the engine and
// thruster nozzles, and `bake`, which joins a group's fixed meshes into one for each finish so a
// room or the hull is drawn in a few calls. Every file in this folder may use these; none changes
// them. A fitting only one file uses is written in that file.
import { THREE, std, basic, box, cyl, sign, glow, text, fitFont, canvasTex } from '../../../storyboard/rig.js';

///////////////
// Colours
///////////////

// The working paint: a pale warm grey, worn; the ochre as one broad band along cab and spine; a
// dark anti-glare panel ahead of the windscreen; black and yellow where people step or climb.
export const ACCENT = '#D9A21B';
export const PAINT = { hull: '#B9B6AC', plate: '#8F8D86', dark: '#2E3236', rough: 0.72, metal: 0.05 };

export const PAL = {
  paint: PAINT.hull,                                // the hull's working grey
  panel: PAINT.plate,                               // access panels, a shade darker
  band: ACCENT,                                     // the ochre band
  ochreWorn: '#B98B22',                             // ochre where it has faded
  glare: '#202326',                                 // the anti-glare panel, matt black
  dark: PAINT.dark,                                 // structure, frames
  steel: '#7E8388',                                 // bare steel: struts, rails
  chrome: '#AEB3B8',                                // oleo struts, polished fittings
  rubber: '#17181A',                                // tyres, seals
  soot: '#1A1A1A',                                  // exhaust soot
  streak: '#5C5A52',                                // dirty water streaks
  rust: '#7A3E22',                                  // rust bloom at fittings
  hazard: '#E8B21C',                                // hazard yellow
  hazardInk: '#111111',                             // and its black
  danger: '#C8261C',                                // DANGER red
  fleet: '#4F6577',                                 // the fleet's pod blue
  rustPod: '#8A3A28',                               // a borrowed rust-red container
  fadedPod: '#66735C',                              // a faded green container
  stencil: '#1A1C20',                               // hull stencils
  white: '#ECEBE6',                                 // white lettering
  glass: '#2A3A44',                                 // the cab glass from outside, dark with a glow behind
  glow: '#FFD9A0',                                  // the cab's warm light
  burn: '#FFB070',                                  // the main engines' flame
  lift: '#9FD8FF',                                  // the lift thrusters' blue
  red: '#FF3B30',
  green: '#3BFF7A',
  amber: '#FFB627',
  lamp: '#FFF4DE',                                  // work lamps
  // Inside.
  floor: '#3F4347',                                 // tread plate
  wall: '#C9C5B6',                                  // painted wall panels, cream
  quilt: '#7E8A6C',                                 // quilted insulation blankets, olive
  trim: '#2B2F33',                                  // frames and trim inside
  console: '#5A6168',                               // panel faces
  bezel: '#0C0D0F',                                 // dial bezels
  cushion: '#56606B',                               // seat cloth
  webbing: '#B0361F',                               // red troop-seat webbing
  strap: '#C8B78E',                                 // beige cargo straps
  net: '#E8E4DA',                                   // white strap net
  bag: '#E2DED2',                                   // stowage bags
  pallet: '#8A6A44',                                // wooden skids
  wrap: '#1C1D1F',                                  // black load sheeting
  wood: '#6B4A2E',                                  // the table's trim
  screen: '#7CFFB0',                                // green screen type
  screenBack: '#06100B',
  ink: '#EDEDE6',                                   // panel lettering
};

// The colour of each pod by its `colour` in plan.js.
export const POD_PAINT = { fleet: PAL.fleet, rust: PAL.rustPod, faded: PAL.fadedPod };

export const FACE = '"Avenir Next Condensed", "Arial Narrow", Arial, sans-serif';
export const STENCIL = '"DIN Condensed", "Arial Narrow", Arial, sans-serif';

export const lit = (color) => basic(color, { fog: false });

// A fixed scatter: the same number every time for the same i, 0 to 1.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Materials
///////////////

// The hull's materials, made from the paint kit the engine hands build(). One set per build.
export function hullMats(m) {
  return {
    paint: m.hull,
    panel: m.plate,
    dark: m.dark,
    band: m.accent,
    glare: std(PAL.glare, { rough: 0.95 }),
    steel: std(PAL.steel, { rough: 0.5, metal: 0.6 }),
    chrome: std(PAL.chrome, { rough: 0.25, metal: 0.9 }),
    rubber: std(PAL.rubber, { rough: 0.95 }),
    soot: std(PAL.soot, { rough: 1 }),
    hazard: std(PAL.hazard, { rough: 0.6 }),
    // The cab glass from outside: dark and nearly opaque, lit warm from behind; from inside it is
    // not drawn at all (one-sided), so the room's own windows show through it.
    glass: std(PAL.glass, { rough: 0.1, metal: 0.4, opacity: 0.88, emissive: '#3A2A14' }),
    lamp: lit(PAL.lamp),
    pods: Object.fromEntries(Object.entries(POD_PAINT).map(([key, color]) => [key, std(color, { rough: 0.8, metal: 0.1 })])),
  };
}

// The inside's materials, made fresh for each room so each is thrown away with it. All are
// plain colours, so bake() can join them.
export function mats() {
  const s = (color, rough = 0.85, metal = 0) => std(color, { rough, metal });
  return {
    floor: s(PAL.floor, 0.7, 0.4),
    wall: s(PAL.wall, 0.8),
    quilt: s(PAL.quilt, 1),
    trim: s(PAL.trim, 0.6, 0.2),
    console: s(PAL.console, 0.7, 0.1),
    bezel: s(PAL.bezel, 0.4, 0.3),
    steel: s(PAL.steel, 0.45, 0.6),
    chrome: s(PAL.chrome, 0.25, 0.9),
    cushion: s(PAL.cushion, 1),
    webbing: s(PAL.webbing, 1),
    strap: s(PAL.strap, 1),
    bag: s(PAL.bag, 1),
    pallet: s(PAL.pallet, 1),
    wrap: s(PAL.wrap, 0.6),
    wood: s(PAL.wood, 0.8),
    hazard: s(PAL.hazard, 0.6),
    ink: s(PAL.hazardInk, 0.6),
    danger: s(PAL.danger, 0.6),
    rubber: s(PAL.rubber, 0.95),
    band: s(PAL.band, 0.55),
    lamp: lit(PAL.lamp),
    amber: lit(PAL.amber),
    red: lit(PAL.red),
    green: lit(PAL.green),
  };
}

///////////////
// Shapes
///////////////

const UP = new THREE.Vector3(0, 1, 0);

// A round tube from point a to point b, radius r: struts, rails, pipes, rungs.
export function tube(parent, a, b, r, material, sides = 8, shadow = false) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const length = from.distanceTo(to);
  const mesh = cyl(parent, r, r, length, material, 0, 0, 0, sides, shadow);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, to.sub(from).normalize());
  return mesh;
}

// Tubes along a run of points.
export function run(parent, points, r, material, sides = 8) {
  for (let i = 0; i < points.length - 1; i += 1) tube(parent, points[i], points[i + 1], r, material, sides);
}

// A box with its faces square to the given yaw (radians about y), placed at its middle.
export function slabAt(parent, w, h, d, material, [x, y, z], yaw = 0, shadow = false) {
  const mesh = box(parent, w, h, d, material, x, y, z, shadow);
  mesh.rotation.y = yaw;
  return mesh;
}

///////////////
// Paint, stencils and weathering
///////////////

// A decal: a flat transparent panel w by h metres laid on a hull face, drawn with that face's
// working wear. `wear` says what: seams (panel lines every so many metres across and along),
// rivets along them, streaks running down from fittings, soot from a nozzle's side, chips at the
// edges, scuffs at the bottom. Deterministic for its `seed`. `o` places it as sign() does.
export function decal(parent, w, h, wear = {}, o = {}) {
  const seed = wear.seed ?? 1;
  return sign(parent, w, h, (pen, pw, ph) => {
    const ppm = pw / w;
    pen.clearRect(0, 0, pw, ph);
    pen.lineCap = 'round';
    if (wear.seams) {
      const [across, along] = wear.seams;
      pen.strokeStyle = 'rgba(20,20,18,0.42)';
      pen.lineWidth = Math.max(1, ppm * 0.012);
      for (let x = across; x < w - 0.05; x += across) {
        pen.beginPath();
        pen.moveTo(x * ppm, 0);
        pen.lineTo(x * ppm, ph);
        pen.stroke();
      }
      for (let y = along; y < h - 0.05; y += along) {
        pen.beginPath();
        pen.moveTo(0, y * ppm);
        pen.lineTo(pw, y * ppm);
        pen.stroke();
      }
      if (wear.rivets) {
        pen.fillStyle = 'rgba(30,30,26,0.5)';
        const r = Math.max(0.8, ppm * 0.008);
        for (let x = across; x < w - 0.05; x += across) {
          for (let y = 0.05; y < h; y += 0.09) pen.fillRect(x * ppm - ppm * 0.03 - r, y * ppm, r * 2, r * 2);
        }
        for (let y = along; y < h - 0.05; y += along) {
          for (let x = 0.05; x < w; x += 0.09) pen.fillRect(x * ppm, y * ppm + ppm * 0.03, r * 2, r * 2);
        }
      }
    }
    for (let i = 0; i < (wear.streaks ?? 0); i += 1) {
      const x = (0.05 + 0.9 * hash(seed * 31 + i)) * pw;
      const top = hash(seed * 17 + i) * ph * 0.4;
      const long = (0.25 + 0.5 * hash(seed * 7 + i)) * ph;
      const fall = pen.createLinearGradient(0, top, 0, top + long);
      fall.addColorStop(0, 'rgba(70,66,56,0.45)');
      fall.addColorStop(1, 'rgba(70,66,56,0)');
      pen.fillStyle = fall;
      pen.fillRect(x, top, ppm * (0.04 + 0.08 * hash(seed + i)), long);
    }
    if (wear.soot) {
      // Soot spread from one edge: 'left', 'right', 'top' or 'bottom'.
      const edge = wear.soot;
      const [x0, y0, x1, y1] = edge === 'left' ? [0, 0, pw * 0.6, 0] : edge === 'right' ? [pw, 0, pw * 0.4, 0] : edge === 'top' ? [0, 0, 0, ph * 0.6] : [0, ph, 0, ph * 0.4];
      const black = pen.createLinearGradient(x0, y0, x1, y1);
      black.addColorStop(0, 'rgba(16,15,14,0.85)');
      black.addColorStop(1, 'rgba(16,15,14,0)');
      pen.fillStyle = black;
      pen.fillRect(0, 0, pw, ph);
    }
    for (let i = 0; i < (wear.chips ?? 0); i += 1) {
      const onTop = hash(seed * 13 + i) > 0.5;
      const x = hash(seed * 3 + i) * pw;
      const y = onTop ? hash(seed * 5 + i) * ppm * 0.06 : ph - hash(seed * 5 + i) * ppm * 0.06;
      pen.fillStyle = i % 3 ? 'rgba(120,118,110,0.8)' : 'rgba(110,60,34,0.7)';
      pen.beginPath();
      pen.ellipse(x, y, ppm * (0.015 + 0.03 * hash(seed + i * 9)), ppm * (0.01 + 0.02 * hash(seed + i * 11)), hash(i) * 3, 0, Math.PI * 2);
      pen.fill();
    }
    if (wear.scuffs) {
      const dirt = pen.createLinearGradient(0, ph, 0, ph * 0.7);
      dirt.addColorStop(0, 'rgba(60,54,44,0.5)');
      dirt.addColorStop(1, 'rgba(60,54,44,0)');
      pen.fillStyle = dirt;
      pen.fillRect(0, ph * 0.7, pw, ph * 0.3);
    }
  }, { ppm: wear.ppm ?? 48, transparent: true, ...o });
}

// Words stencilled on: block capitals in `color` on nothing, or on a ground when `ground` is
// given. `size` is the capitals' height in metres; the panel is sized to the words.
export function stencil(parent, words, size, o = {}) {
  const lines = String(words).split('\n');
  const long = Math.max(...lines.map((line) => line.length));
  const w = o.w ?? size * 0.62 * long + size * 0.6;
  const h = o.h ?? size * 1.35 * lines.length + size * 0.3;
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    if (o.ground) {
      pen.fillStyle = o.ground;
      pen.fillRect(0, 0, pw, ph);
    }
    if (o.frame) {
      pen.strokeStyle = o.frame;
      pen.lineWidth = ph * 0.06;
      pen.strokeRect(pen.lineWidth, pen.lineWidth, pw - pen.lineWidth * 2, ph - pen.lineWidth * 2);
    }
    const px = (size / h) * ph;
    lines.forEach((line, i) => {
      const font = fitFont(pen, line, pw * 0.92, Math.round(px), o.family ?? STENCIL, o.weight ?? 700, o.track ?? 1);
      text(pen, line, pw / 2, ph * ((i + 0.5) / lines.length) + px * 0.05, { font, color: o.color ?? PAL.stencil, align: 'center', base: 'middle', track: `${o.track ?? 1}px` });
    });
  }, { ppm: o.ppm ?? Math.max(60, Math.round(220 * (0.12 / Math.max(0.05, size)))), transparent: !o.ground, ...o.at });
}

// A DANGER arrow, as on a working airframe: red outline, the word, an arrow pointing `point`
// ('left' or 'right' on the panel).
export function danger(parent, w, words, point, o = {}) {
  const h = w * 0.32;
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    pen.strokeStyle = PAL.danger;
    pen.fillStyle = PAL.danger;
    pen.lineWidth = ph * 0.07;
    const tip = point === 'left' ? 0.04 : 0.96;
    const back = point === 'left' ? 0.22 : 0.78;
    pen.beginPath();
    pen.moveTo(pw * tip, ph * 0.5);
    pen.lineTo(pw * back, ph * 0.1);
    pen.lineTo(pw * back, ph * 0.3);
    pen.lineTo(pw * (point === 'left' ? 0.96 : 0.04), ph * 0.3);
    pen.lineTo(pw * (point === 'left' ? 0.96 : 0.04), ph * 0.7);
    pen.lineTo(pw * back, ph * 0.7);
    pen.lineTo(pw * back, ph * 0.9);
    pen.closePath();
    pen.stroke();
    const font = fitFont(pen, words, pw * 0.6, Math.round(ph * 0.3), STENCIL, 700, 1);
    text(pen, words, pw * 0.56 - (point === 'left' ? 0 : pw * 0.12), ph * 0.52, { font, color: PAL.danger, align: 'center', base: 'middle' });
  }, { ppm: 160, transparent: true, ...o });
}

// Black and yellow stripes at 45 degrees on a panel w by h, for sills, steps and edges.
export function hazard(parent, w, h, o = {}) {
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.fillStyle = PAL.hazard;
    pen.fillRect(0, 0, pw, ph);
    pen.fillStyle = PAL.hazardInk;
    const step = Math.max(pw, ph) / Math.max(2, Math.round(Math.max(w, h) / 0.12));
    for (let x = -ph; x < pw + ph; x += step * 2) {
      pen.beginPath();
      pen.moveTo(x, ph);
      pen.lineTo(x + step, ph);
      pen.lineTo(x + step + ph, 0);
      pen.lineTo(x + ph, 0);
      pen.closePath();
      pen.fill();
    }
  }, { ppm: 120, ...o });
}

///////////////
// Fittings
///////////////

// A work lamp: a housing, a lit lens and, if `halo`, a soft glow round it. `face` is the way the
// lens looks: 'down', 'up', '+z', '-z', '+x' or '-x'. Returns { lens, halo }.
export function lamp(parent, [x, y, z], o = {}) {
  const size = o.size ?? 0.16;
  const face = o.face ?? 'down';
  const color = o.color ?? PAL.lamp;
  const along = { down: [0, -1, 0], up: [0, 1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1], '+x': [1, 0, 0], '-x': [-1, 0, 0] }[face];
  const housing = cyl(parent, size * 0.62, size * 0.5, size * 0.5, o.body ?? std(PAL.dark, { rough: 0.6 }), x, y, z, 10, false);
  housing.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...along).negate());
  const lens = cyl(parent, size * 0.5, size * 0.5, 0.012, lit(color), x + along[0] * size * 0.26, y + along[1] * size * 0.26, z + along[2] * size * 0.26, 12, false);
  lens.quaternion.copy(housing.quaternion);
  if (o.guard) {
    for (let i = -1; i <= 1; i += 1) {
      const bar = box(parent, size * 1.1, 0.012, 0.012, o.body ?? std(PAL.dark, { rough: 0.6 }), x + along[0] * size * 0.34, y + along[1] * size * 0.34, z + along[2] * size * 0.34, false);
      bar.quaternion.copy(housing.quaternion);
      bar.translateZ(i * size * 0.3);
    }
  }
  const halo = o.halo ? glow(parent, color, o.halo, x + along[0] * size * 0.4, y + along[1] * size * 0.4, z + along[2] * size * 0.4, o.opacity ?? 0.7) : null;
  return { lens, halo, housing };
}

// A strip lamp in a wire guard, `len` long, along x or z ('x' or 'z'), lit face down.
export function stripLamp(parent, [x, y, z], len, along = 'z', material = null) {
  const lens = box(parent, along === 'x' ? len : 0.07, 0.02, along === 'x' ? 0.07 : len, material ?? lit(PAL.lamp), x, y, z, false);
  const body = std(PAL.trim, { rough: 0.6 });
  box(parent, along === 'x' ? len + 0.04 : 0.11, 0.05, along === 'x' ? 0.11 : len + 0.04, body, x, y + 0.035, z, false);
  for (let i = 0; i <= Math.round(len / 0.15); i += 1) {
    const t = -len / 2 + (i * len) / Math.round(len / 0.15);
    box(parent, along === 'x' ? 0.008 : 0.11, 0.03, along === 'x' ? 0.11 : 0.008, body, x + (along === 'x' ? t : 0), y - 0.02, z + (along === 'x' ? 0 : t), false);
  }
  return lens;
}

// A ladder of round rungs between two side rails, from `foot` up to `head` (each [x, y, z] of
// the ladder's middle), `half` its half width, its rails across x or z (`across`).
export function ladder(parent, foot, head, material, o = {}) {
  const half = o.half ?? 0.22;
  const across = o.across ?? 'x';
  const off = (p, s) => (across === 'x' ? [p[0] + s * half, p[1], p[2]] : [p[0], p[1], p[2] + s * half]);
  for (const s of [-1, 1]) tube(parent, off(foot, s), off(head, s), o.rail ?? 0.025, material, 8);
  const rise = head[1] - foot[1];
  const count = Math.max(2, Math.round(rise / (o.pitch ?? 0.28)));
  for (let i = 1; i < count; i += 1) {
    const k = i / count;
    const at = foot.map((v, j) => v + (head[j] - v) * k);
    tube(parent, off(at, -1), off(at, 1), o.rung ?? 0.018, material, 6);
  }
}

// A square hatch frame in a floor or ceiling: a coaming round the opening at height y, black and
// yellow on its top face. `at` is the opening's middle [x, z], `half` its half sizes.
export function hatchFrame(parent, [x, z], [hx, hz], y, o = {}) {
  const lip = o.lip ?? 0.06;
  const depth = o.depth ?? 0.08;
  const body = o.material ?? std(PAL.dark, { rough: 0.6 });
  box(parent, hx * 2 + lip * 2, depth, lip, body, x, y - depth / 2, z + hz + lip / 2, false);
  box(parent, hx * 2 + lip * 2, depth, lip, body, x, y - depth / 2, z - hz - lip / 2, false);
  box(parent, lip, depth, hz * 2, body, x + hx + lip / 2, y - depth / 2, z, false);
  box(parent, lip, depth, hz * 2, body, x - hx - lip / 2, y - depth / 2, z, false);
  const strip = (w, d, sx, sz) => hazard(parent, w, d, { x: sx, y: y + 0.002, z: sz, rx: -Math.PI / 2 });
  strip(hx * 2 + lip * 2, lip, x, z + hz + lip / 2);
  strip(hx * 2 + lip * 2, lip, x, z - hz - lip / 2);
  strip(lip, hz * 2, x + hx + lip / 2, z);
  strip(lip, hz * 2, x - hx - lip / 2, z);
}

// A rack of stowage bags strapped in, as on a cargo craft's walls: `w` wide, `h` tall, standing
// on the floor at [x, y, z] against a wall whose face looks `facing` (a yaw). Bags of a few sizes
// in rows, beige straps across each row, the frame round it.
export function rack(parent, m, [x, y, z], w, h, facing = 0, seed = 1) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = facing;
  parent.add(group);
  const deep = 0.42;
  for (const sx of [-w / 2, w / 2]) box(group, 0.04, h, deep, m.steel, sx, h / 2, 0, false);
  const rows = Math.max(1, Math.round(h / 0.45));
  const rowH = h / rows;
  for (let r = 0; r < rows; r += 1) {
    box(group, w, 0.03, deep, m.steel, 0, r * rowH + 0.015, 0, false);
    let at = -w / 2 + 0.03;
    let i = 0;
    while (at < w / 2 - 0.12) {
      const bw = Math.min(w / 2 - 0.03 - at, 0.25 + 0.3 * hash(seed * 19 + r * 7 + i));
      const bh = rowH * (0.7 + 0.22 * hash(seed * 23 + r * 5 + i));
      box(group, bw - 0.02, bh, deep * 0.9, m.bag, at + bw / 2, r * rowH + 0.03 + bh / 2, 0.01, false);
      at += bw;
      i += 1;
    }
    box(group, w, 0.05, 0.01, m.strap, 0, r * rowH + rowH * 0.55, deep / 2 + 0.01, false);
  }
  box(group, w + 0.04, 0.04, deep, m.steel, 0, h, 0, false);
  return group;
}

// A strap net: a diamond mesh of white straps, w by h, see-through between them, with buckled
// edge straps. Placed as sign() places a panel.
export function net(parent, w, h, o = {}) {
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    const ppm = pw / w;
    const cell = (o.cell ?? 0.3) * ppm;
    pen.strokeStyle = o.color ?? PAL.net;
    pen.lineWidth = Math.max(2, ppm * 0.035);
    for (let d = -ph; d < pw + ph; d += cell) {
      pen.beginPath();
      pen.moveTo(d, 0);
      pen.lineTo(d + ph, ph);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(d, ph);
      pen.lineTo(d + ph, 0);
      pen.stroke();
    }
    pen.lineWidth = Math.max(3, ppm * 0.05);
    pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, pw - pen.lineWidth, ph - pen.lineWidth);
    pen.fillStyle = '#9A9A94';
    for (let x = cell; x < pw; x += cell * 2) pen.fillRect(x - ppm * 0.03, ph - ppm * 0.06, ppm * 0.06, ppm * 0.05);
  }, { ppm: 60, transparent: true, double: true, ...o });
}

// A crew seat on a pedestal and floor rails: cushion and back in cloth, armrests, a headrest, a
// harness over the back. Built facing +z at the origin of the group it returns, which stands at
// `at` (its floor point) turned to `facing` (a yaw: PI looks +z). `name` names the group, so a
// control can point at it.
export function seat(parent, m, at, facing = Math.PI, name = '') {
  const group = new THREE.Group();
  group.position.set(...at);
  group.rotation.y = facing - Math.PI;
  if (name) group.name = name;
  parent.add(group);
  for (const sx of [-0.18, 0.18]) box(group, 0.05, 0.03, 0.75, m.steel, sx, 0.015, 0, false);
  cyl(group, 0.07, 0.09, 0.32, m.trim, 0, 0.19, 0, 10, false);
  box(group, 0.5, 0.1, 0.5, m.trim, 0, 0.38, 0, false);
  box(group, 0.48, 0.1, 0.48, m.cushion, 0, 0.47, 0.02, false);
  const back = new THREE.Group();
  back.position.set(0, 0.45, -0.24);
  back.rotation.x = -0.14;
  group.add(back);
  box(back, 0.5, 0.72, 0.1, m.trim, 0, 0.38, -0.02, false);
  box(back, 0.46, 0.66, 0.08, m.cushion, 0, 0.38, 0.05, false);
  box(back, 0.3, 0.2, 0.09, m.cushion, 0, 0.86, 0.03, false);
  for (const sx of [-0.12, 0.12]) box(back, 0.05, 0.7, 0.012, m.strap, sx, 0.4, 0.1, false);
  box(back, 0.3, 0.05, 0.012, m.strap, 0, 0.18, 0.1, false);
  for (const sx of [-0.28, 0.28]) {
    box(group, 0.06, 0.05, 0.38, m.trim, sx, 0.68, -0.02, false);
    box(group, 0.04, 0.2, 0.04, m.steel, sx, 0.56, -0.18, false);
  }
  return group;
}

// A room's shell: a floor, a ceiling and four walls round a box from x[0] to x[1], z[0] to z[1],
// floor at y[0] and ceiling at y[1]. `gaps` cut doorways and windows out of walls: { wall: '+x',
// '-x', '+z' or '-z', at (the gap's middle along the wall), half (its half width), low and high
// (its sill and head over the floor) }. `skip` leaves out whole faces ('floor', 'ceiling' or a
// wall). Walls are `t` thick, standing outside the box so its inside is the given size.
export function shell(parent, m, { x, z, y, gaps = [], skip = [], t = 0.05, floor = m.floor, wall = m.wall, ceiling = m.wall }) {
  const [x0, x1] = x;
  const [z0, z1] = z;
  const [y0, y1] = y;
  const h = y1 - y0;
  if (!skip.includes('floor')) box(parent, x1 - x0, 0.08, z1 - z0, floor, (x0 + x1) / 2, y0 - 0.04, (z0 + z1) / 2, false);
  if (!skip.includes('ceiling')) box(parent, x1 - x0 + t * 2, t, z1 - z0 + t * 2, ceiling, (x0 + x1) / 2, y1 + t / 2, (z0 + z1) / 2, false);
  const walls = {
    '+x': { from: z0, to: z1, place: (a, b, lo, hi) => box(parent, t, hi - lo, b - a, wall, x1 + t / 2, y0 + (lo + hi) / 2, (a + b) / 2, false) },
    '-x': { from: z0, to: z1, place: (a, b, lo, hi) => box(parent, t, hi - lo, b - a, wall, x0 - t / 2, y0 + (lo + hi) / 2, (a + b) / 2, false) },
    '+z': { from: x0 - t, to: x1 + t, place: (a, b, lo, hi) => box(parent, b - a, hi - lo, t, wall, (a + b) / 2, y0 + (lo + hi) / 2, z1 + t / 2, false) },
    '-z': { from: x0 - t, to: x1 + t, place: (a, b, lo, hi) => box(parent, b - a, hi - lo, t, wall, (a + b) / 2, y0 + (lo + hi) / 2, z0 - t / 2, false) },
  };
  for (const [name, { from, to, place }] of Object.entries(walls)) {
    if (skip.includes(name)) continue;
    const cuts = gaps.filter((gap) => gap.wall === name).sort((a, b) => a.at - b.at);
    let at = from;
    for (const gap of cuts) {
      const a = gap.at - gap.half;
      const b = gap.at + gap.half;
      if (a > at + 0.005) place(at, a, 0, h);
      const low = gap.low ?? 0;
      const high = Math.min(h, gap.high ?? h);
      if (low > 0.005) place(a, b, 0, low);
      if (high < h - 0.005) place(a, b, high, h);
      at = b;
    }
    if (to > at + 0.005) place(at, to, 0, h);
  }
}

///////////////
// Gauges and switches, drawn on panels
///////////////

// A round dial in a black bezel at (cx, cy), radius r pixels: a scale, a needle at `value` (0 to
// 1 of its sweep), and a short label under the hub.
export function gauge(pen, cx, cy, r, value, label = '', color = '#E8E6DC') {
  pen.fillStyle = PAL.bezel;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#15181B';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = color;
  pen.lineWidth = Math.max(1, r * 0.05);
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const k = i % 5 === 0 ? 0.62 : 0.7;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    pen.lineTo(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k);
    pen.stroke();
  }
  pen.strokeStyle = '#D64A2A';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.74, Math.PI * 2.05, Math.PI * 2.25);
  pen.stroke();
  const a = Math.PI * 0.75 + Math.min(1, Math.max(0, value)) * Math.PI * 1.5;
  pen.strokeStyle = '#F4F2EA';
  pen.lineWidth = Math.max(1.5, r * 0.08);
  pen.beginPath();
  pen.moveTo(cx, cy);
  pen.lineTo(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66);
  pen.stroke();
  pen.fillStyle = '#2A2D31';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.1, 0, Math.PI * 2);
  pen.fill();
  if (label) text(pen, label, cx, cy + r * 0.45, { font: `700 ${Math.max(6, Math.round(r * 0.22))}px ${FACE}`, color, align: 'center', base: 'middle' });
}

// A row of toggle switches drawn on a panel: `count` of them from x0 to x1 at height y, `up`
// says which are thrown up, `guarded` which have a red guard over them.
export function toggles(pen, x0, x1, y, size, count, up = () => true, guarded = () => false) {
  for (let i = 0; i < count; i += 1) {
    const x = x0 + ((i + 0.5) / count) * (x1 - x0);
    pen.fillStyle = '#0E0F11';
    pen.fillRect(x - size * 0.35, y - size * 0.35, size * 0.7, size * 0.7);
    pen.fillStyle = '#C9CDD2';
    const t = up(i) ? -1 : 1;
    pen.fillRect(x - size * 0.09, y + (t < 0 ? -size * 0.6 : 0), size * 0.18, size * 0.6);
    if (guarded(i)) {
      pen.strokeStyle = '#C8261C';
      pen.lineWidth = Math.max(1, size * 0.12);
      pen.strokeRect(x - size * 0.42, y - size * 0.7, size * 0.84, size * 1.1);
    }
  }
}

///////////////
// Nozzles
///////////////

const REST = 1e-4;                                  // the length an unlit plume is shrunk to

// A bell nozzle: its throat lit when it burns, a plume and a halo past its lip. `at` is the lip's
// middle, `r` the lip's radius, `len` the bell's length; `down` points it at the deck instead of
// aft. Returns { group, throat, fire, plume, halo }: fire holds what is lit, off at rest (fire
// hidden, the throat dark); flight.js lights it.
export function nozzle(parent, hm, at, r, len, o = {}) {
  const group = new THREE.Group();
  group.position.set(...at);
  if (o.down) group.rotation.x = -Math.PI / 2;     // its axis along -y instead of -z
  parent.add(group);
  const sides = o.sides ?? 28;
  const profile = [];
  for (let i = 0; i <= 8; i += 1) {
    const k = i / 8;
    profile.push(new THREE.Vector2(r * (0.42 + 0.58 * k ** 1.6), len * (1 - k)));
  }
  const bell = new THREE.Mesh(new THREE.LatheGeometry(profile, sides), std(PAL.steel, { rough: 0.45, metal: 0.7, side: THREE.DoubleSide }));
  bell.rotation.x = Math.PI / 2;                    // the lathe's y along +z: lip at z = 0, throat forward
  group.add(bell);
  const collar = cyl(group, r * 0.48, r * 0.48, len * 0.18, hm.dark, 0, 0, len * 1.05, sides, false);
  collar.rotation.x = Math.PI / 2;
  const ring = cyl(group, r * 1.03, r * 1.03, 0.05, hm.soot, 0, 0, 0.02, sides, false);
  ring.rotation.x = Math.PI / 2;
  const throat = cyl(group, r * 0.4, r * 0.4, 0.02, basic('#2A1C12', { fog: false }), 0, 0, len * 0.96, sides, false);
  throat.rotation.x = Math.PI / 2;
  const fire = new THREE.Group();
  fire.visible = false;
  fire.scale.set(1, 1, REST);                       // shrunk to nothing while unlit, so it adds nothing to the hull's size
  group.add(fire);
  const color = o.color ?? PAL.burn;
  const plume = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * (o.reach ?? 6), sides, 1, true), basic(color, { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide }));
  plume.rotation.x = -Math.PI / 2;                  // widest at the lip, tapering aft
  plume.position.z = -r * (o.reach ?? 6) / 2;
  fire.add(plume);
  const core = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, r * (o.reach ?? 6) * 0.45, sides, 1, true), basic('#FFF6E4', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide }));
  core.rotation.x = -Math.PI / 2;
  core.position.z = -r * (o.reach ?? 6) * 0.225;
  fire.add(core);
  const halo = glow(fire, color, r * 4.2, 0, 0, -r * 0.4, 0);
  return { group, throat, fire, plume, core, halo, r, hot: color };
}

///////////////
// Fewer draw calls
///////////////

// Join a group's fixed meshes into one mesh for each finish: the same kind of material, roughness,
// metalness, shading and side, each mesh's colour carried on its corners. Only direct children
// are joined, and only plain ones: a mesh with a name (a control points at it), a picture, a see-
// through or glowing material, a window or screen (`userData.outside`), or `userData.keep` is left
// as it is, as is anything in a subgroup (what moves). The triangles are the same; only the calls
// are fewer.
export function bake(group) {
  const lots = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.name || mesh.userData.keep || mesh.userData.outside || mesh.children.length) continue;
    const m = mesh.material;
    if (Array.isArray(m) || m.map || m.transparent || m.alphaTest || m.vertexColors || mesh.geometry.morphAttributes?.position) continue;
    if (!(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) continue;
    if (m.isMeshStandardMaterial && m.emissive.getHex() !== 0) continue;
    const round = (v) => Math.round(v * 20) / 20;
    const key = m.isMeshBasicMaterial ? `lamp|${m.side}|${m.fog}` : `std|${round(m.roughness)}|${round(m.metalness)}|${m.flatShading}|${m.side}`;
    if (!lots.has(key)) lots.set(key, { material: m, meshes: [] });
    lots.get(key).meshes.push(mesh);
  }
  for (const [key, { material, meshes }] of lots) {
    if (meshes.length < 2) continue;
    const pieces = meshes.map((mesh) => {
      mesh.updateMatrix();
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      g.applyMatrix4(mesh.matrix);
      return { g, color: mesh.material.color };
    });
    const count = pieces.reduce((sum, { g }) => sum + g.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    let at = 0;
    for (const { g, color: c } of pieces) {
      const n = g.attributes.position.count;
      position.set(g.attributes.position.array, at * 3);
      if (g.attributes.normal) normal.set(g.attributes.normal.array, at * 3);
      for (let i = 0; i < n; i += 1) color.set([c.r, c.g, c.b], (at + i) * 3);
      at += n;
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.computeBoundingSphere();
    const joined = material.isMeshBasicMaterial
      ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: material.fog, side: material.side })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: material.roughness, metalness: material.metalness, flatShading: material.flatShading, side: material.side });
    const mesh = new THREE.Mesh(geometry, joined);
    mesh.castShadow = meshes.some((one) => one.castShadow);
    mesh.receiveShadow = meshes.some((one) => one.receiveShadow);
    mesh.userData.baked = key;
    for (const one of meshes) group.remove(one);
    group.add(mesh);
  }
  return group;
}

export { canvasTex };
