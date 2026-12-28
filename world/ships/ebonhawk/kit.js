// What every file of the Ebon Hawk shares: its materials, inside and out, as Knights of the Old
// Republic shows them (outside, weathered white-grey panels with the blocks rust-red to rust-brown,
// dark rust stripes over the disc and grey-green tube housings; inside, as K1 has it, dark gunmetal
// and grey-green plated walls, hex-perforated deck plates, white bar and strip lamps, cyan glowing
// panels of linked circles and blue screens), the heaps many small parts are gathered into so each
// room draws in a few calls, the painters for its panels and displays, KOTOR's round doorways, how a
// display shows the sessions of a space, and the blink of a tell-tale while a session waits on the
// owner. The old sliding door (slider, ajarFor) is kept for the rooms not yet rebuilt.
import { THREE, std, basic, canvasTex, text } from '../../../storyboard/rig.js';
import { palette, roundedBox, wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

// The hull outside, as the ship file paints it.
export const HULL = {
  hull: '#B4B1A8',                                  // weathered white-grey panels: the disc, the flanks
  plate: '#8A8882',                                 // the darker grey plates
  dark: '#2C3034',                                  // recesses, the glazing band's frames, the legs
  accent: '#9A4628',                                // rust-red: the blocks' ends and tops, the stripes over the disc
  rust: '#7A4026',                                  // rust-brown: the darker block faces, the arc band
  tube: '#5B675E',                                  // the grey-green tube housings
  ribbed: '#3F4743',                                // the ribbed tubes inside them
  glass: '#1B2630',                                 // the cockpit's glazing seen from outside
};

// Amber nozzle annulus, darker inset and pale lift plumes.
export const BURN = { ring: '#F8A24C', core: '#6B301B', cold: '#3A2A24', jet: '#F4F8FF' };

// The surfaces inside.
export const INSIDE = {
  wall: '#3E4541',                                  // dark grey-green gunmetal plates
  seam: '#23282A',                                  // the darker seams between them
  rib: '#2C3233',                                   // ribs, frames and the round doorways' rings
  deck: '#3B3F3F',                                  // hex-perforated plates
  ceiling: '#2E3433',
  white: '#4E5853',                                 // the med bay's grey-green panels, lit by its frosted panes
  rust: '#5A3328',                                  // dark red-brown trim, as K2 has it
  leather: '#4A2C28',                               // the cockpit seats' dark red-brown backs
  console: '#14191B',                               // console faces
  green: '#46524C',                                 // grey-green housings and lockers
  gunmetal: '#4A5052',                              // bare metal fittings
};

// The lamps of the inside: white bar and strip lamps, the cyan of the linked-circle panels, blue
// screens, the pale blue over the bunks, small red, green and amber tell-tales, the holo table.
export const LAMPS = {
  amber: '#FFC27A',
  green: '#6DFFA8',
  blue: '#4FA8FF',
  red: '#FF4B3E',
  holo: '#7FE8FF',
  kolto: '#4FE3B0',
  seat: '#CFE4F2',                                  // cool, as the cockpit's own light
  white: '#EEF4F6',                                 // bar and strip lamps, the doorways' arcs
  cyan: '#62F0FF',                                  // the linked-circle wall panels
  pale: '#BFE2F4',                                  // the lit panels over the bunks
  disc: '#F4F8F6',                                  // the hold's big round ceiling lamp, the table's top
};

// The colours of a display: blue on near black, as every screen aboard is; the galaxy map's
// yellow-orange.
export const DISPLAY = { ink: '#7CC8FF', blue: '#4FA8FF', back: '#06111A', amber: '#FFB347', red: '#FF5A3D', pale: '#C9DCEA', galaxy: '#FFC04A' };
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

///////////////
// Batching
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// A heap of triangles for one material, made into one mesh at the end.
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

// How far a box's edges are eased: a quarter of its thinnest side, 14 mm at most; none under 3 mm,
// where nobody would see it.
const easing = (half) => {
  const r = Math.min(Math.min(...half) * 0.5, 0.014);
  return r < 0.003 ? 0 : r;
};

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w'). Its edges and corners are eased: a narrow face along each, its
// normals running from one side's to the next, so a lamp rolls round it. The edges of a face left
// off stay square, so the box still meets what it was cut to stand against.
export function block(into, c, axes, half, skip = []) {
  const dirs = axes.map(unit);
  const r = easing(half);
  const gone = (a, s) => skip.includes(`${s > 0 ? '+' : '-'}${'uvw'[a]}`);
  const inset = (a, s) => s * (half[a] - (gone(a, s) ? 0 : r));
  const place = (k) => [0, 1, 2].map((d) => c[d] + k[0] * dirs[0][d] + k[1] * dirs[1][d] + k[2] * dirs[2][d]);
  const facing = (a, s) => dirs[a].map((x) => x * s);
  // The corner of the face across axis `a` nearest the box's own corner `s` (three signs).
  const corner = (a, s) => place([0, 1, 2].map((b) => (b === a ? s[a] * half[a] : inset(b, s[b]))));
  for (let a = 0; a < 3; a += 1) {
    const [b, e] = [(a + 1) % 3, (a + 2) % 3];
    const signs = (sa, sb, se) => {
      const s = [];
      [s[a], s[b], s[e]] = [sa, sb, se];
      return s;
    };
    for (const sa of [-1, 1]) {
      if (gone(a, sa)) continue;
      const n = facing(a, sa);
      quad(into, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((s) => corner(a, signs(sa, ...s))), n);
      if (!r) continue;
      for (const sb of [-1, 1]) {
        if (gone(b, sb)) continue;
        const m = facing(b, sb);
        const [low, high] = [signs(sa, sb, -1), signs(sa, sb, 1)];
        quad(into, [corner(a, low), corner(a, high), corner(b, high), corner(b, low)], n.map((x, d) => x + m[d]), undefined, [n, n, m, m]);
      }
    }
  }
  if (!r) return;
  const hand = dot(cross(dirs[0], dirs[1]), dirs[2]);
  for (let i = 0; i < 8; i += 1) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    if (s.some((sign, a) => gone(a, sign))) continue;
    for (const a of s[0] * s[1] * s[2] * hand > 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...corner(a, s));
      into.normal.push(...facing(a, s[a]));
      into.uv.push(0.5, 0.5);
    }
  }
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A round rod from a to b, of `sides` faces or as many more as its thickness needs to read round.
export function rod(into, a, b, radius, least = 6) {
  const sides = Math.max(least, radius >= 0.045 ? 16 : radius >= 0.018 ? 12 : radius >= 0.009 ? 8 : 0);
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

// An upright drum about [x, z], from y0 to y1: its side, and its top when `cap`, the rim between
// them eased.
export function drum(into, x, z, r, y0, y1, least = 12, cap = true) {
  const sides = Math.max(least, r >= 0.2 ? 28 : r >= 0.05 ? 20 : 12);
  const ease = cap ? Math.min(0.014, r * 0.25, Math.abs(y1 - y0) * 0.4) : 0;
  const [top, brim] = [y1 - ease, r - ease];
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * TAU);
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const [na, nb, up] = [[ca, 0, sa], [cb, 0, sb], [0, 1, 0]];
    quad(into, [[x + r * ca, y0, z + r * sa], [x + r * cb, y0, z + r * sb], [x + r * cb, top, z + r * sb], [x + r * ca, top, z + r * sa]], [(ca + cb) / 2, 0, (sa + sb) / 2], undefined, [na, nb, nb, na]);
    if (cap) {
      quad(into, [[x + r * ca, top, z + r * sa], [x + r * cb, top, z + r * sb], [x + brim * cb, y1, z + brim * sb], [x + brim * ca, y1, z + brim * sa]], [(ca + cb) / 2, 1, (sa + sb) / 2], undefined, [na, nb, up, up]);
      for (const i of [0, 1, 2]) into.position.push(...[[x, y1, z], [x + brim * cb, y1, z + brim * sb], [x + brim * ca, y1, z + brim * sa]][i]);
      for (let i = 0; i < 3; i += 1) into.normal.push(...up);
      into.uv.push(0.5, 0.5, 0.5 + cb / 2, 0.5 + sb / 2, 0.5 + ca / 2, 0.5 + sa / 2);
    }
  }
}

// One mesh of everything put in `into`, or null when nothing was. A material marked metrePlate
// has its flat faces mapped in room metres, so a panel texture keeps one scale on every part.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData.metrePlate) {
    // Each triangle by the way it lies, not by its corners' normals, which an eased edge turns.
    const { uv: uvs, position: at } = into;
    for (let i = 0; i < at.length; i += 9) {
      const [p, q, o] = [0, 3, 6].map((k) => at.slice(i + k, i + k + 3));
      const [nx, ny, nz] = cross(sub(q, p), sub(o, p)).map(Math.abs);
      const flat = ny > Math.max(nx, nz);
      for (let j = i; j < i + 9; j += 3) {
        uvs[(j / 3) * 2] = at[j + (nx > nz && !flat ? 2 : 0)];
        uvs[(j / 3) * 2 + 1] = at[j + (flat ? 2 : 1)];
      }
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// Every heap in `bins` made into a mesh of the shared material of the same name, in `zone`.
export function meshes(zone, bins, prefix) {
  const shared = surfaces();
  for (const [name, into] of Object.entries(bins)) if (shared[name]) mesh(zone, into, shared[name], `${prefix}-${name}`);
}

// An unseen box round a small control, so it is easier to point at: a lever, a lid, a switch.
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
// Painters
///////////////

// A material drawn on a canvas and repeated; `metre` maps it in room metres (see mesh above).
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.2, flat: false });
  material.map = map;
  if (o.bump) {
    material.bumpMap = map;
    material.bumpScale = o.bump;
  }
  if (o.metre) material.userData.metrePlate = true;
  return material;
}

// One metre of wall: dark gunmetal panels, a darker seam round each, a row of fasteners, and a
// little grime gathered low.
export function wallPanel(pen, w, h, base = INSIDE.wall) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = INSIDE.seam;
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(0, h / 2 - 1, w, 2);
  pen.fillStyle = 'rgba(255, 255, 255, 0.07)';
  pen.fillRect(0, 3, w, 1);
  pen.fillStyle = 'rgba(20, 24, 24, 0.6)';
  for (let k = 0; k < 4; k += 1) {
    pen.beginPath();
    pen.arc(10 + (k * w) / 4, 10, 2, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = `rgba(16, 20, 20, ${0.08 + 0.1 * hash(i + 11)})`;
    pen.fillRect(w * hash(i + 31), h * (0.55 + 0.45 * hash(i + 77)), 2 + 14 * hash(i + 5), 1.2);
  }
}

// One metre of deck: KOTOR's hex-perforated plates (27, 32, 36), rows of small six-sided holes in a
// grey plate, a seam round each half-metre plate and a little scuffing.
export function hexDeck(pen, w, h) {
  pen.fillStyle = INSIDE.deck;
  pen.fillRect(0, 0, w, h);
  const step = w / 14;
  const r = step * 0.34;
  pen.fillStyle = '#151817';
  for (let j = 0; j < 17; j += 1) {
    for (let i = 0; i < 15; i += 1) {
      const cx = i * step + (j % 2 ? step / 2 : 0);
      const cy = j * step * 0.866;
      pen.beginPath();
      for (let k = 0; k < 6; k += 1) pen.lineTo(cx + r * Math.cos((k * TAU) / 6 + TAU / 12), cy + r * Math.sin((k * TAU) / 6 + TAU / 12));
      pen.fill();
    }
  }
  pen.fillStyle = '#1A1D1C';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(0, h / 2 - 1, w, 2);
  pen.fillRect(w / 2 - 1, 0, 2, h);
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = `rgba(160, 166, 160, ${0.03 + 0.05 * hash(i + 301)})`;
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 1 + 8 * hash(i + 77), 1.2);
  }
}

// One metre of deck: dark grating, its bars and the shadow between them, its plates' seams. Kept for
// the rooms not yet rebuilt; the deck is hexDeck.
export function grating(pen, w, h) {
  pen.fillStyle = '#26282B';
  pen.fillRect(0, 0, w, h);
  const step = w / 16;
  pen.fillStyle = INSIDE.deck;
  for (let i = 0; i < 16; i += 1) pen.fillRect(i * step + 1, 0, step * 0.62, h);
  pen.fillStyle = '#4A4D52';
  for (let i = 0; i < 4; i += 1) pen.fillRect(0, (i * h) / 4, w, 3);
  pen.fillStyle = '#1A1B1E';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, 0, 2, h);
  for (let i = 0; i < 80; i += 1) {
    pen.fillStyle = `rgba(150, 150, 146, ${0.04 + 0.06 * hash(i + 301)})`;
    pen.fillRect(w * hash(i + 3), h * hash(i + 401), 1 + 6 * hash(i + 77), 1.2);
  }
}

// A hazard edge: rust-red and dark diagonal bands.
export function hazard(pen, w, h) {
  pen.fillStyle = '#2A2C2E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = INSIDE.rust;
  for (let x = -h; x < w + h; x += h * 2) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h, 0);
    pen.lineTo(x + h * 1.8, 0);
    pen.lineTo(x + h * 0.8, h);
    pen.fill();
  }
}

// A round gauge on a panel: a dark track and a lit arc to `sweep`.
export function gauge(pen, x, y, r, color, sweep) {
  pen.lineWidth = r * 0.28;
  pen.strokeStyle = '#26303A';
  pen.beginPath();
  pen.arc(x, y, r, Math.PI * 0.75, Math.PI * 2.25);
  pen.stroke();
  pen.strokeStyle = color;
  pen.beginPath();
  pen.arc(x, y, r, Math.PI * 0.75, Math.PI * sweep);
  pen.stroke();
}

// The galaxy as the Ebon Hawk's map shows it: two spiral arms of stars round a bright core, the
// worlds of the voyage marked and named: Taris, laid waste, in ash grey and struck through; the
// Star Maps' worlds and Yavin's station; the Unknown World (Lehon) and the Star Forge over it in
// the Forge's orange. Each is [name, x, y, kind], x and y as shares of the map across and down.
export const WORLDS = [
  ['TARIS', 0.3, 0.32, 'ruin'],
  ['DANTOOINE', 0.68, 0.26, ''],
  ['TATOOINE', 0.78, 0.62, ''],
  ['KASHYYYK', 0.24, 0.66, ''],
  ['MANAAN', 0.55, 0.8, ''],
  ['KORRIBAN', 0.42, 0.16, ''],
  ['YAVIN', 0.13, 0.45, ''],
  ['UNKNOWN WORLD', 0.7, 0.93, 'forge'],
  ['STAR FORGE', 0.87, 0.84, 'forge'],
];
// The colours a world is drawn in by its kind: its ring, and its name.
export const WORLD_INK = { ruin: ['#8E8A84', '#B4ADA4'], forge: ['#FF7A4A', '#FF9A6E'], '': ['#FFD27A', '#FFE2A8'] };
// A world's ring on a map, struck through when it lies in ruins.
export function worldMark(pen, x, y, r, kind, width) {
  pen.strokeStyle = WORLD_INK[kind][0];
  pen.lineWidth = width;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.stroke();
  if (kind !== 'ruin') return;
  pen.beginPath();
  pen.moveTo(x - r * 1.4, y - r * 1.4);
  pen.lineTo(x + r * 1.4, y + r * 1.4);
  pen.moveTo(x + r * 1.4, y - r * 1.4);
  pen.lineTo(x - r * 1.4, y + r * 1.4);
  pen.stroke();
}
export function galaxy(pen, w, h) {
  const [cx, cy] = [w / 2, h / 2];
  pen.clearRect(0, 0, w, h);
  const core = pen.createRadialGradient(cx, cy, 0, cx, cy, w * 0.16);
  core.addColorStop(0, 'rgba(255, 244, 220, 0.95)');
  core.addColorStop(1, 'rgba(98, 210, 255, 0)');
  pen.fillStyle = core;
  pen.fillRect(0, 0, w, h);
  for (let arm = 0; arm < 2; arm += 1) {
    for (let i = 0; i < 420; i += 1) {
      const turn = i * 0.012;
      const spread = (hash(i + arm * 1000) - 0.5) * (0.05 + turn * 0.05);
      const a = turn * 1.9 + arm * Math.PI + spread * 4;
      const d = w * (0.05 + turn * 0.085 + spread * 0.4);
      const size = 1 + hash(i * 3 + arm) * 2.5;
      pen.fillStyle = hash(i * 7 + arm) > 0.8 ? 'rgba(255, 230, 190, 0.9)' : 'rgba(120, 214, 255, 0.75)';
      pen.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, size, size);
    }
  }
  for (const [name, x, y, kind] of WORLDS) {
    worldMark(pen, w * x, h * y, w * 0.018, kind, 3);
    text(pen, name, w * x, h * y - w * 0.03, { font: `700 ${Math.round(w * 0.032)}px ${FACE}`, color: WORLD_INK[kind][1], align: 'center', base: 'alphabetic', track: '2px' });
  }
}

///////////////
// The inside
///////////////

// The dim light between the lamps: cool off the lit ceilings, next to none off the dark deck.
palette('ebonhawk', {
  sky: new THREE.Color('#8FA3A6').multiplyScalar(0.22),
  ground: new THREE.Color('#5A5650').multiplyScalar(0.14),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain each material wears (wear.js), over the colour it has: a smuggler's ship a
// long time from a yard, so plate is brushed and streaked and paint is chipped, but the fittings in use are clean.
const WORN = { ship: 'ebonhawk', room: 'room', ahead: 0, scale: 1, grime: 0.32, chips: 0.002, relief: 0.2, spread: 0.2, dirt: '#2A241D' };
const SOFT = { chips: 0, relief: 0.1, grime: 0.3 };
const PLATED = { set: 'metal', setScale: 0.9, setStrength: [0.9, 1.3, 1.3], mirror: 0.25 };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.3, 1.8, 1], grime: 0.3, mirror: 0.5 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [1, 3, 1.4], grime: 0.35 };
const CHIPPED = { set: 'painted', setScale: 1.2, setStrength: [0.12, 0.9, 0.6], chips: 0.02 };
const GRAIN = {
  wall: PLATED,
  deck: { set: 'grit', setScale: 0.8, setStrength: [0.5, 0.8, 0.7], chips: 0.015 },
  hazard: CHIPPED,
  panel: PLATED,
  rib: { set: 'steel', setScale: 0.8, setStrength: [0.5, 1, 1], mirror: 0.25 },
  ceiling: { set: 'panels', setScale: 1.8, setStrength: [0.4, 1, 0.6] },
  white: ENAMEL,
  rust: CHIPPED,
  leather: { set: 'leather', setScale: 0.5, setStrength: [0.8, 4, 1.6], ...SOFT },
  console: ENAMEL,
  pipe: BRUSHED,
  chrome: { ...BRUSHED, setStrength: [0.7, 0.9, 0.8], chips: 0, relief: 0.12, mirror: 0.9 },
  crate: CHIPPED,
  drum: PLATED,
  cloth: { set: 'canvas', setScale: 0.3, setStrength: [0.8, 1.8, 0.8], ...SOFT },
  door: ENAMEL,
  gunmetal: BRUSHED,
  green: ENAMEL,
  trim: CHIPPED,
};

// The materials of the inside, made once and shared by every file. The solid ones are drawn with the
// normals their parts carry, not faceted, or no eased edge would show.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    wall: painted(wallPanel, [128, 128], { rough: 0.72, metal: 0.1, metre: true }),
    deck: painted(hexDeck, [256, 256], { rough: 0.75, metal: 0.45, bump: 0.01, metre: true }),
    hazard: painted(hazard, [256, 32], { rough: 0.8, metal: 0.2 }),
    panel: std(INSIDE.wall, { rough: 0.7, metal: 0.1 }),
    rib: std(INSIDE.rib, { rough: 0.6, metal: 0.4 }),
    ceiling: std(INSIDE.ceiling, { rough: 0.8, metal: 0.1 }),
    white: std(INSIDE.white, { rough: 0.6, metal: 0.05 }),
    rust: std(INSIDE.rust, { rough: 0.6, metal: 0.1 }),
    leather: std(INSIDE.leather, { rough: 0.85 }),
    console: std(INSIDE.console, { rough: 0.5, metal: 0.3 }),
    pipe: std('#6B6F72', { rough: 0.5, metal: 0.5, flat: false }),
    chrome: std('#C9CDD1', { rough: 0.2, metal: 0.85, flat: false }),
    crate: std('#6E6658', { rough: 0.85, metal: 0.1 }),
    drum: std('#4F5660', { rough: 0.6, metal: 0.3, flat: false }),
    cloth: std('#6A6458', { rough: 0.95 }),
    door: std('#9C988E', { rough: 0.6, metal: 0.2 }),
    amber: basic(LAMPS.amber),
    green: basic(LAMPS.green),
    blue: basic(LAMPS.blue),
    red: basic(LAMPS.red),
    strip: basic(LAMPS.white),
    gunmetal: std(INSIDE.gunmetal, { rough: 0.5, metal: 0.6 }),
    green: std(INSIDE.green, { rough: 0.65, metal: 0.35 }),
    trim: std(INSIDE.rust, { rough: 0.7, metal: 0.15 }),
    cyan: basic(LAMPS.cyan),
    pale: basic(LAMPS.pale),
    disc: basic('#C3D1CE'),
    screen: basic(DISPLAY.blue),
  };
  for (const [name, grain] of Object.entries(GRAIN)) {
    shared[name].flatShading = false;
    wear(shared[name], { ...WORN, ...grain });
  }
  return shared;
}

// The floor plan laid bare, for a part not yet built: each walkable shape of `area` as a plate of
// deck at its floor, and a post at each of its corners, so its floor can be seen and walked. A part
// that builds its room calls this no more.
let bare = null;
export function planMarks(zone, area) {
  bare ??= { floor: painted(grating, [256, 256], { rough: 0.8, metal: 0.4, metre: true }), post: painted(wallPanel, [64, 64], { rough: 0.7, metre: true }) };
  for (const shape of area.shapes) {
    const into = bin();
    const at = (x, z) => [x, (shape.floor ? shape.floor(x, z) : shape.y ?? 0) + 0.005, z];
    let corners = [];
    if (shape.kind === 'rect') {
      const [cx, cz] = shape.at;
      const [hx, hz] = shape.half;
      corners = [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx + hx, cz + hz], [cx - hx, cz + hz]];
      quad(into, corners.map(([x, z]) => at(x, z)), [0, 1, 0]);
    } else if (shape.kind === 'circle') {
      const [cx, cz] = shape.at;
      const ring = Array.from({ length: 25 }, (_, i) => [cx + shape.r * Math.cos((i / 24) * TAU), cz + shape.r * Math.sin((i / 24) * TAU)]);
      for (let i = 0; i < 24; i += 1) quad(into, [at(cx, cz), at(...ring[i]), at(...ring[i + 1]), at(cx, cz)], [0, 1, 0]);
      corners = [0, 6, 12, 18].map((i) => ring[i]);
    } else if (shape.kind === 'poly') {
      corners = shape.points;
      for (let i = 1; i < corners.length - 1; i += 1) quad(into, [at(...corners[0]), at(...corners[i]), at(...corners[i + 1]), at(...corners[i + 1])], [0, 1, 0]);
    } else if (shape.kind === 'ring') {
      const [cx, cz] = shape.at;
      const point = (r, a) => [cx + r * Math.sin(a), cz + r * Math.cos(a)];
      const steps = 12;
      for (let i = 0; i < steps; i += 1) {
        const [a, b] = [shape.a0 + ((shape.a1 - shape.a0) * i) / steps, shape.a0 + ((shape.a1 - shape.a0) * (i + 1)) / steps];
        quad(into, [at(...point(shape.r0, a)), at(...point(shape.r0, b)), at(...point(shape.r1, b)), at(...point(shape.r1, a))], [0, 1, 0]);
      }
      corners = [point(shape.r0, shape.a0), point(shape.r1, shape.a0), point(shape.r1, shape.a1), point(shape.r0, shape.a1)];
    } else if (shape.kind === 'path') {
      for (let i = 0; i < shape.points.length - 1; i += 1) {
        const [[ax, az], [bx, bz]] = [shape.points[i], shape.points[i + 1]];
        const long = Math.hypot(bx - ax, bz - az) || 1;
        const [nx, nz] = [((bz - az) / long) * shape.half, (-(bx - ax) / long) * shape.half];
        quad(into, [at(ax - nx, az - nz), at(bx - nx, bz - nz), at(bx + nx, bz + nz), at(ax + nx, az + nz)], [0, 1, 0]);
      }
      corners = [shape.points[0], shape.points[shape.points.length - 1]];
    }
    mesh(zone, into, bare.floor, `ebonhawk-bare-${area.id}`);
    for (const [x, z] of corners) {
      const post = bin();
      const [, y] = at(x, z);
      cube(post, 0.08, 1.2, 0.08, x, y + 0.6, z, ['-v']);
      mesh(zone, post, bare.post, `ebonhawk-bare-${area.id}-post`);
    }
  }
}

///////////////
// Doors
///////////////

const DOOR_REACH = 2.2;                             // the feet this near a doorway open its leaf
const DOOR_OPEN = 0.5;                              // seconds to slide open, and shut
const DOOR_HOLD = 1.5;                              // seconds it stays open after the feet leave
const smooth = (p) => p * p * (3 - 2 * p);

// A doorway in KOTOR's way: a frame of ribs round the opening, rust-red on its inner edge, lit down
// both jambs, and one leaf that slides sideways into the wall. The rust-red edge stands 4 mm proud
// of the ribs on its inner face and on both faces through the wall, so no two faces share a plane. `at` is the middle of the sill,
// `facing` the yaw that looks through it (0 toward -z), `span` [wide, tall]. The frame goes into
// `bins` (rib, rust and strip heaps); the leaf is returned in `door.leaf`, a group for the caller
// to add to its zone and for ajarFor to slide.
export function slider(bins, at, facing, span) {
  const [x, y, z] = at;
  const [wide, tall] = span;
  const look = [-Math.sin(facing), 0, -Math.cos(facing)];
  const along = [Math.cos(facing), 0, -Math.sin(facing)];
  const axes = [along, [0, 1, 0], look];
  const point = (u, v, w) => [x + along[0] * u + look[0] * w, y + v, z + along[2] * u + look[2] * w];
  for (const side of [-1, 1]) {
    block(bins.rib, point(side * (wide / 2 + 0.08), tall / 2 + 0.06, 0), axes, [0.08, tall / 2 + 0.06, 0.18]);
    block(bins.rust, point(side * (wide / 2 + 0.002), tall / 2, 0), axes, [0.006, tall / 2, 0.184]);
    for (const w of [-0.19, 0.19]) block(bins.strip, point(side * (wide / 2 + 0.1), tall / 2, w), axes, [0.025, tall / 2 - 0.15, 0.005]);
  }
  block(bins.rib, point(0, tall + 0.09, 0), axes, [wide / 2 + 0.16, 0.09, 0.18]);
  block(bins.rust, point(0, tall - 0.002, 0), axes, [wide / 2, 0.006, 0.184]);
  const leaf = new THREE.Group();
  leaf.position.set(x, y, z);
  leaf.rotation.y = facing;
  const panel = new THREE.Group();
  leaf.add(panel);
  const plate = new THREE.Mesh(roundedBox(wide + 0.08, tall, 0.06, 0.014, 2), surfaces().door);
  plate.position.y = tall / 2;
  panel.add(plate);
  const band = new THREE.Mesh(roundedBox(wide + 0.085, 0.14, 0.065, 0.01, 2), surfaces().rust);
  band.position.y = tall * 0.55;
  panel.add(band);
  return { leaf, panel, at, facing, span, ajar: 0, seen: -Infinity, t: null };
}

// How far open a sliding door is at time t, 0 shut to 1 open: it opens over half a second when
// the feet come within DOOR_REACH of it on its own floor and shuts DOOR_HOLD seconds after they
// leave. Moves the leaf into the wall to match and returns the value.
export function ajarFor(own, drive = {}, t = 0) {
  const feet = drive.feet;
  const near = !!feet && Math.hypot(feet.x - own.at[0], feet.z - own.at[2]) < DOOR_REACH && Math.abs((feet.y ?? own.at[1]) - own.at[1]) < 1.2;
  if (near) own.seen = t;
  const want = near || t - own.seen < DOOR_HOLD;
  const dt = own.t === null ? 0 : Math.min(0.1, Math.max(0, t - own.t));
  own.t = t;
  own.ajar = Math.min(1, Math.max(0, own.ajar + (want ? 1 : -1) * (dt / DOOR_OPEN)));
  if (own.panel) own.panel.position.x = smooth(own.ajar) * (own.span[0] + 0.1);
  return own.ajar;
}

///////////////
// Sessions
///////////////

// A session's state as the rest of the world shows it: its colour and its word.
export const STATE = { blocked: '#FF6B5A', done: '#8BE39A', unknown: '#FFD45A', working: '#86CBFF', idle: '#EFE3A6' };
export const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const EMPTY = ['No space yet:', 'press Shift N'];

// The sessions, whoever needs the owner first.
export const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));

// A key string for what a display of sessions shows, so it is redrawn only when that changes.
export const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);

// Whether a red tell-tale is lit at time t: steady off while nothing waits, blinking about twice a
// second while a session waits on the owner (drive.cloister). `phase` staggers lamps.
export const blink = (t, cloister, phase = 0) => !!cloister && (t * 2.2 + phase) % 1 < 0.5;

///////////////
// Round doorways
///////////////

// KOTOR's round doorway (25, 26, 29, 30, 39): a thick ring frame round a round opening whose
// bottom is cut by the floor, a white light arc down each side of the ring on both its faces, and a
// square collar from the ring out to the rectangle a room cuts in its wall (ringCut). `at` is the
// middle of the sill, `facing` the yaw that looks through it (0 toward -z), `span` [width at the
// floor, height]. The frame goes into `bins.rib`, the arcs into `bins.strip`.
const RING_WIDE = 0.24;                             // the ring's face, radially
const RING_DEEP = 0.22;                             // half its depth through the wall
const RING_SEGMENTS = 40;
const RING_EASE = 0.012;                            // the turn of its edges
const ARC = (52 * Math.PI) / 180;
export function ringShape(span) {
  const [wide, tall] = span;
  const c = (tall * tall - (wide * wide) / 4) / (2 * tall);
  return { c, r: tall - c };
}
// The rectangle a room cuts in its wall for a round doorway: half its width and its height.
export function ringCut(span) {
  const { c, r } = ringShape(span);
  const out = r + RING_WIDE + 0.04;
  return { half: out, high: c + out };
}
export function ringDoor(bins, at, facing, span) {
  const [x, y, z] = at;
  const { c, r } = ringShape(span);
  const look = [-Math.sin(facing), 0, -Math.cos(facing)];
  const along = [Math.cos(facing), 0, -Math.sin(facing)];
  const point = (u, v, w) => [x + along[0] * u + look[0] * w, y + v, z + along[2] * u + look[2] * w];
  const out = r + RING_WIDE;
  const box = out + 0.04;
  const casting = bins.panel ?? bins.rib;
  const t0 = -Math.asin(Math.min(1, c / r));
  const angle = (k) => t0 + ((Math.PI - 2 * t0) * k) / RING_SEGMENTS;
  const at2 = (t, radius) => [Math.cos(t) * radius, Math.max(0, c + Math.sin(t) * radius)];
  // The collar's edge: where the line out from the middle meets the square round the ring.
  const edge = (t) => {
    const [cu, sv] = [Math.cos(t), Math.sin(t)];
    const k = box / Math.max(Math.abs(cu), Math.abs(sv), 1e-6);
    return [cu * k, Math.max(0, c + sv * k)];
  };
  // Which way a corner at angle t faces: `outward` from the middle, `through` along the way through.
  const faces = (t, outward, through) => unit([0, 1, 2].map((d) => (along[d] * Math.cos(t) + (d === 1 ? Math.sin(t) : 0)) * outward + look[d] * through));
  for (let k = 0; k < RING_SEGMENTS; k += 1) {
    const [a, b] = [angle(k), angle(k + 1)];
    const mid = (a + b) / 2;
    // A band round the ring from [radius, w] to [radius, w], its corners facing `from` and `to`.
    const band = (into, [r0, w0], [r1, w1], from, to) => {
      const [p, q] = [r0, r1].map((radius) => [at2(a, radius), at2(b, radius)]);
      const lift = ([u, v], w) => point(u, v, typeof w === 'function' ? w(v) : w);
      quad(into, [lift(p[0], w0), lift(p[1], w0), lift(q[1], w1), lift(q[0], w1)], faces(mid, from[0] + to[0], from[1] + to[1]), undefined, [faces(a, ...from), faces(b, ...from), faces(b, ...to), faces(a, ...to)]);
    };
    const deep = RING_DEEP - RING_EASE;
    band(bins.rib, [r, -deep], [r, deep], [-1, 0], [-1, 0]);     // the bore, facing in toward the middle
    for (const side of [-1, 1]) {
      const w = side * RING_DEEP;
      const back = w - side * 0.06;
      const crest = (v) => w + side * 0.025 * Math.min(1, Math.max(0, (v - 0.22) / 0.25));
      const [inner, face, shoulder] = [[-0.5, side], [0, side], [0.13, side]];
      band(bins.rib, [r, w - side * RING_EASE], [r + RING_EASE, w], [-1, 0], inner);
      band(casting, [r + RING_EASE, w], [r + 0.045, crest], inner, face);
      band(bins.rib, [r + 0.045, crest], [out - RING_EASE, w], face, shoulder);
      band(bins.rib, [out - RING_EASE, w], [out, w - side * RING_EASE], shoulder, [1, 0]);
      band(bins.rib, [out, w - side * RING_EASE], [out, back], [1, 0], [1, 0]);
      const [oa, ob, ea, eb] = [at2(a, out), at2(b, out), edge(a), edge(b)];
      quad(bins.rib, [point(...oa, back), point(...ob, back), point(...eb, back), point(...ea, back)], look.map((v) => v * side));
    }
  }
  // Narrow interrupted light strips on the shoulders of the collar.
  const steps = 12;
  const pad = 2 * ARC / steps;
  for (const middle of [0, Math.PI]) {
    for (let k = 0; k < steps; k += 1) {
      const a = middle - ARC + pad * (k + (k % 3 === 0 ? 0.34 : 0));
      const b = middle - ARC + pad * (k + 1);
      if (Math.min(at2(a, r + 0.075)[1], at2(b, r + 0.075)[1]) <= 0.02) continue;
      const turn = (a + b) / 2;
      for (const [from, to] of [[a, turn], [turn, b]]) {
        const [ia, ib, oa, ob] = [at2(from, r + 0.075), at2(to, r + 0.075), at2(from, r + 0.101), at2(to, r + 0.101)];
        for (const side of [-1, 1]) {
          const w = side * (RING_DEEP + 0.025);
          quad(bins.strip, [point(ia[0], ia[1], w), point(ib[0], ib[1], w), point(ob[0], ob[1], w), point(oa[0], oa[1], w)], look.map((v) => v * side));
        }
      }
    }
  }
}

///////////////
// Wall panels and lamps
///////////////

// The cyan glowing wall panels of two to four linked circles (25, 26, 28, 29, 30, 31): `count`
// circles of `size` metres in a row, across or (vertical) up the panel, ringed and linked by short
// bars on a dark plate. One texture per count and way round, shared by every panel. The panel faces
// +z before it is turned: set its rotation.y to face the room.
const PANELS = new Map();
export function circlePanel(parent, count, o = {}) {
  const size = o.size ?? 0.34;
  const vertical = !!o.vertical;
  const key = `${count}|${vertical}`;
  if (!PANELS.has(key)) {
    const ppm = 220;
    const [long, short] = [count * size + 0.12, size + 0.12];
    const [w, h] = vertical ? [short, long] : [long, short];
    const map = canvasTex(Math.round(w * ppm), Math.round(h * ppm), (pen, pw, ph) => {
      pen.fillStyle = '#081418';
      pen.fillRect(0, 0, pw, ph);
      pen.strokeStyle = 'rgba(98, 240, 255, 0.55)';
      pen.lineWidth = ppm * 0.012;
      pen.strokeRect(pen.lineWidth, pen.lineWidth, pw - 2 * pen.lineWidth, ph - 2 * pen.lineWidth);
      const r = (size * ppm) / 2 - ppm * 0.03;
      const centres = Array.from({ length: count }, (_, i) => {
        const along = (0.06 + size / 2 + i * size) * ppm;
        return vertical ? [pw / 2, along] : [along, ph / 2];
      });
      pen.shadowColor = LAMPS.cyan;
      pen.shadowBlur = ppm * 0.05;
      pen.strokeStyle = LAMPS.cyan;
      pen.lineWidth = ppm * 0.03;
      for (const [cx, cy] of centres) {
        pen.beginPath();
        pen.arc(cx, cy, r, 0, TAU);
        pen.stroke();
        pen.fillStyle = 'rgba(98, 240, 255, 0.12)';
        pen.fill();
      }
      for (let i = 0; i < count - 1; i += 1) {
        const [[ax, ay], [bx, by]] = [centres[i], centres[i + 1]];
        pen.beginPath();
        pen.moveTo(ax + (vertical ? 0 : r), ay + (vertical ? r : 0));
        pen.lineTo(bx - (vertical ? 0 : r), by - (vertical ? r : 0));
        pen.stroke();
      }
    });
    PANELS.set(key, { geometry: new THREE.PlaneGeometry(w, h), material: new THREE.MeshBasicMaterial({ map, toneMapped: false }) });
  }
  const { geometry, material } = PANELS.get(key);
  const made = new THREE.Mesh(geometry, material);
  made.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  made.rotation.y = o.ry ?? 0;
  made.name = o.name ?? 'ebonhawk-circles';
  parent.add(made);
  return made;
}

// A white bar lamp: a dark housing `long` metres along `along` ([x, y, z], level) with its lit bar
// under it, hung with its underside at `at`. The housing goes into `bins.rib`, the bar into
// `bins.strip`.
export function barLamp(bins, at, along, long, wide = 0.12) {
  const a = unit(along);
  const side = unit(cross([0, 1, 0], a));
  const axes = [a, [0, 1, 0], side];
  block(bins.rib, [at[0], at[1] + 0.05, at[2]], axes, [long / 2 + 0.03, 0.035, wide / 2 + 0.02], ['-v']);
  block(bins.strip, [at[0], at[1] + 0.008, at[2]], axes, [long / 2, 0.008, wide / 2 - 0.01], ['+v']);
}

///////////////
// The hull's skin
///////////////

// One hull plate of `size` metres a side, as the game's texture has it (01, 03, 05, 13, 14): a
// base colour broken into rectangular panels of slightly different tone by dark panel lines, small
// greebled plates, fasteners, and grime streaked down from the seams. `rust` adds rust spots.
function plating(base, o = {}) {
  return (pen, w, h) => {
    const c = new THREE.Color(base).convertLinearToSRGB();   // canvas pixels are sRGB, Color holds linear
    const tone = (k) => `rgb(${Math.round(c.r * 255 * k)}, ${Math.round(c.g * 255 * k)}, ${Math.round(c.b * 255 * k)})`;
    pen.fillStyle = tone(1);
    pen.fillRect(0, 0, w, h);
    // Panels: rows of varied height, each split into varied widths.
    let y = 0;
    let row = 0;
    while (y < h) {
      const tall = h * (0.12 + 0.16 * hash(row * 7 + 3));
      let x = 0;
      let col = 0;
      while (x < w) {
        const wide = w * (0.1 + 0.22 * hash(row * 31 + col * 13 + 5));
        pen.fillStyle = tone(0.9 + 0.16 * hash(row * 17 + col * 29 + 1));
        pen.fillRect(x, y, wide, tall);
        pen.fillStyle = 'rgba(20, 20, 22, 0.55)';
        pen.fillRect(x, y, wide, 2);
        pen.fillRect(x, y, 2, tall);
        if (hash(row * 5 + col * 3 + 9) > 0.7) {
          pen.fillStyle = tone(0.72);
          pen.fillRect(x + wide * 0.2, y + tall * 0.25, wide * 0.4, tall * 0.3);
        }
        x += wide;
        col += 1;
      }
      y += tall;
      row += 1;
    }
    // Grime streaked down from the seams.
    for (let i = 0; i < 70; i += 1) {
      const sx = w * hash(i + 501);
      const sy = h * hash(i + 601);
      const long = h * (0.05 + 0.25 * hash(i + 701));
      const g = pen.createLinearGradient(0, sy, 0, sy + long);
      g.addColorStop(0, `rgba(30, 26, 22, ${0.18 + 0.2 * hash(i + 801)})`);
      g.addColorStop(1, 'rgba(30, 26, 22, 0)');
      pen.fillStyle = g;
      pen.fillRect(sx, sy, 2 + 5 * hash(i + 901), long);
    }
    if (o.rust) {
      for (let i = 0; i < 40; i += 1) {
        pen.fillStyle = `rgba(90, 40, 20, ${0.15 + 0.25 * hash(i + 1001)})`;
        pen.beginPath();
        pen.arc(w * hash(i + 1101), h * hash(i + 1201), 2 + 10 * hash(i + 1301), 0, TAU);
        pen.fill();
      }
    }
  };
}

// The hull's skins, made once: weathered white-grey, rust-red, rust-brown and the grey-green of the
// tube housings, each a plate PLATE_METRES a side repeated. Faces are mapped by skinUV.
export const PLATE_METRES = 4;
let hullSkins = null;
export function skins() {
  if (hullSkins) return hullSkins;
  const make = (base, o) => {
    const map = canvasTex(512, 512, plating(base, o));
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const material = std('#FFFFFF', { rough: o.rough ?? 0.7, metal: o.metal ?? 0.15, flat: true });
    material.map = map;
    return material;
  };
  hullSkins = {
    white: make(HULL.hull, { rust: false }),
    rust: make(HULL.accent, { rust: true }),
    brown: make(HULL.rust, { rust: true }),
    tube: make(HULL.tube, { rust: false, metal: 0.3 }),
  };
  return hullSkins;
}

// Planar UVs for a hull geometry in hull metres: each corner mapped on the plane its face's normal
// is most nearly square to, one repeat every PLATE_METRES.
export function skinUV(geometry, metres = PLATE_METRES) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [u, v] = ny >= nx && ny >= nz ? [x, z] : nx >= nz ? [z, y] : [x, y];
    uv[i * 2] = u / metres;
    uv[i * 2 + 1] = v / metres;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}
