// What every file of the Manta shares: its colours and paint, the materials of the hull and of each
// room (made fresh for each build, so a build that is thrown away takes its own with it), the heaps
// many small parts are gathered into so each room draws in a few calls, the painters for its plates,
// lining, lettering and stencils, a few fittings every room uses (a lamp behind a lens, a placard,
// a grab handle), and how a display shows the sessions of a space.
//
// The livery is the ship's own and takes its name literally: a manta ray is dark on its back and
// pale underneath, with pale shoulder patches. So the Manta is deep slate on top, worn and
// sun-faded along the leading edge, pale grey underneath, with a pale patch on each wing's upper
// shoulder, mint trim (#3DDC97) on the leading-edge band and the tips, and the trader's house mark
// (a mint ring round a ray's diamond) on the main gear doors.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { palette, smoothed, wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

export const PAL = {
  accent: '#3DDC97',                                // the mint trim
  hull: '#34414B',                                  // deep slate, the upper skin
  faded: '#4A5862',                                 // sun-faded slate along the leading edge and walkway
  plate: '#2B363F',                                 // access panels, a shade darker
  under: '#7E8587',                                 // the underside: a mid grey, a little lighter than the top
  patch: '#8E9A9C',                                 // the shoulder patches on the upper skin
  dark: '#14191D',                                  // throats, gaps, the inside of jet pipes
  line: '#7C8A92',                                  // panel lines on the upper skin
  lineUnder: '#4E5456',                             // and underneath
  stencil: '#D9E1DC',                               // pale stencils on the slate
  ink: '#22282C',                                   // dark stencils on the pale underside
  red: '#D63A2A',                                   // rescue arrows, hinge lines, the nose gear door's edge
  soot: '#1B1714',
  glass: '#9FC9C0',                                 // the canopy's tint
  frame: '#1E262C',                                 // the canopy frame, outside
  frameIn: '#3E5A52',                               // its inner face: painted green-grey, as fighters' are
};

// The paint the ship file exports: the stock kit makes m.hull, m.plate and m.dark from it.
export const PAINT = { hull: PAL.hull, plate: PAL.plate, dark: PAL.dark, rough: 0.62, metal: 0.18 };

// The lamps inside: the cockpit's panel flood and map light, the quarters' warm ceiling lamp and
// reading lamp, the airlock's cold strip, the hold's low wall lamps and its lit far end.
export const LAMPS = {
  flood: '#CFE9FF',
  map: '#FFE2B8',
  cabin: '#FFE9CF',
  reading: '#FFD49A',
  airlock: '#D8F2FF',
  hold: '#F4ECD8',
  far: '#FFF4DE',
  burn: '#FFF6EC',                                  // the white-hot core of the burn
  plume: '#9FD8FF',                                 // and its bloom
};

// The cockpit: grey panels with white lettering, a black glare shield, yellow-and-black striped
// housings, red guarded handles, blue padded seat.
export const COCKPIT = {
  panel: '#5E676E',
  panelDark: '#3A4147',
  shield: '#121518',
  bezel: '#1B1F22',
  seat: '#2D4A6E',
  harness: '#56603A',
  red: '#C8261C',
  yellow: '#E8C21E',
  letter: '#EEF2F4',
  lit: { green: '#5BFF8E', red: '#FF3B2C', amber: '#FFB22E', white: '#F2F6FF', blue: '#7CCBFF' },
};

// The quarters: white locker faces with labels and blue fastener patches, a grey deck, a dark
// upholstered bunk, steel galley.
export const QUARTERS = {
  locker: '#E9ECEA',
  lockerEdge: '#C9CECD',
  velcro: '#5C86C8',
  wall: '#D7DBD8',
  deck: '#5A6166',
  bunk: '#24272A',
  steel: '#A9B1B6',
  hatch: '#E4E7E4',
  hatchRing: '#C9B23A',                             // the yellow arc of latch markings
};

// The hold: a grey deck with roller tracks and rings, quilted grey lining between bare hoop frames,
// red web seats and straps, olive cargo straps, yellow aisle markings.
export const HOLD = {
  deck: '#5C6266',
  roller: '#8D9499',
  ring: '#B9BEC2',
  frame: '#6E777D',
  quilt: '#9EA4A3',
  web: '#B3291F',
  strap: '#5E6B3A',
  chain: '#8A8F92',
  crate: '#7A6A4C',
  drum: '#3F6E8C',
  bag: '#E6E4DB',
  aisle: '#E3B522',
};

///////////////
// Materials
///////////////

// The hull's own materials beyond the stock five: the underside, the faded leading edge, the shoulder
// patches, the throats and pipes, the glass, the lamps' lenses. Made for each build.
export function hullSurfaces() {
  return {
    under: std(PAL.under, { rough: 0.7, metal: 0.1 }),
    faded: std(PAL.faded, { rough: 0.7, metal: 0.12 }),
    patch: std(PAL.patch, { rough: 0.68, metal: 0.1 }),
    throat: basic(PAL.dark),
    pipe: std('#2A2D30', { rough: 0.45, metal: 0.6 }),
    hoop: std('#C9CCCF', { rough: 0.4, metal: 0.5 }),
    gear: std('#C8CDD0', { rough: 0.5, metal: 0.35 }),
    tyre: std('#18191A', { rough: 0.9, metal: 0 }),
    bay: std('#C9CDC8', { rough: 0.75, metal: 0.1 }),
    red: std(PAL.red, { rough: 0.6, metal: 0.05 }),
    glass: basic(PAL.glass, { opacity: 0.1, side: THREE.DoubleSide }),
    frame: std(PAL.frame, { rough: 0.55, metal: 0.3 }),
    frameIn: std(PAL.frameIn, { rough: 0.7, metal: 0.05 }),
    chrome: std('#D6DADC', { rough: 0.2, metal: 0.9 }),
  };
}

// The dim light between the lamps, on what is worn: a cool grey from above, a warmer one off the deck.
palette('manta', {
  sky: new THREE.Color('#B4BEC6').multiplyScalar(0.2),
  ground: new THREE.Color('#6E675E').multiplyScalar(0.16),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain each surface in the rooms wears (wear.js) over the colour it has: a
// working freighter's, handled and grimed but looked after.
const USED = { ship: 'manta', room: 'room', ahead: 0, scale: 1.4, grime: 0.2, chips: 0.004, relief: 0.15, spread: 0.15, dirt: '#24201B', contrast: 1.2, bareRough: 0.6, bareMetal: 0.4 };   // its chips dull, so none glints beside a lamp
const ENAMEL = { set: 'plastic', setScale: 0.5, setStrength: [1.2, 2, 1.5] };
const BRUSHED = { set: 'metal', setScale: 0.3, setStrength: [1.4, 1.8, 1.4], mirror: 0.6, chips: 0 };
const WOVEN = { set: 'canvas', setScale: 0.22, setStrength: [0.9, 2, 1], chips: 0 };
const HIDE = { set: 'leather', setScale: 0.35, setStrength: [0.8, 5, 2], chips: 0 };
const DECK = { set: 'grit', setScale: 0.7, setStrength: [1, 1.8, 1], grime: 0.45 };
const GRAIN = {
  seat: WOVEN,
  shield: HIDE,
  bunk: HIDE,
  velcro: { set: 'suede', setScale: 0.2, setStrength: [0.3, 2, 1], chips: 0 },
  qdeck: DECK,
  hdeck: DECK,
  frame: { ...ENAMEL, grime: 0.45, chips: 0 },            // no bare metal: a chip that close to a roof lamp is a white speck
  crate: { set: 'veneer', setScale: 0.8, setStrength: [3, 1.5, 1], grime: 0.45, chips: 0 },
  drum: { set: 'painted', setScale: 0.9, setStrength: [0.3, 1, 0.8], grime: 0.4 },
};

// A material the rooms lay down is given the grain of what its finish says it is, brushed metal,
// woven cloth or moulded enamel, and smooth shading, so eased edges show. One already worn, one
// seen through and one polished like a visor keep their finish.
function dressed(material) {
  if (material.flatShading) {
    material.flatShading = false;
    material.needsUpdate = true;
  }
  const { metalness, roughness, transparent, alphaTest, userData } = material;
  if (userData.wear || transparent || alphaTest || roughness < 0.3) return;
  wear(material, { ...USED, ...(metalness >= 0.6 ? BRUSHED : roughness >= 0.9 ? WOVEN : ENAMEL) });
}

// A material drawn on a canvas and repeated; `metre` maps it in metres (see mesh below).
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.15, flat: false });
  material.map = map;
  if (o.metre) material.userData.metrePlate = true;
  return material;
}

// The rooms' materials, made once for each build of the inside and shared by every part of it.
// `lit(color)` is a lamp's face: drawn at full brightness, unlit by the room.
export function roomSurfaces() {
  const lit = (color) => basic(color, { fog: false });
  const made = {
    lit,
    panel: std(COCKPIT.panel, { rough: 0.7, metal: 0.15 }),
    panelDark: std(COCKPIT.panelDark, { rough: 0.75, metal: 0.15 }),
    shield: std(COCKPIT.shield, { rough: 0.9, metal: 0 }),
    bezel: std(COCKPIT.bezel, { rough: 0.55, metal: 0.3 }),
    seat: std(COCKPIT.seat, { rough: 0.85, metal: 0 }),
    harness: std(COCKPIT.harness, { rough: 0.9, metal: 0 }),
    red: std(COCKPIT.red, { rough: 0.5, metal: 0.1 }),
    yellow: std(COCKPIT.yellow, { rough: 0.55, metal: 0.05 }),
    stripes: painted(stripes, [64, 64], { rough: 0.6 }),
    frameIn: std(PAL.frameIn, { rough: 0.7, metal: 0.05 }),
    glass: basic(PAL.glass, { opacity: 0.06, side: THREE.DoubleSide, fog: false }),   // one light tint: the hull's glass lies over it in flight
    steel: std(QUARTERS.steel, { rough: 0.35, metal: 0.7 }),
    wall: std(QUARTERS.wall, { rough: 0.8, metal: 0.05 }),
    locker: painted(lockerFace, [128, 128], { rough: 0.6, metal: 0.05 }),
    velcro: std(QUARTERS.velcro, { rough: 0.95, metal: 0 }),
    qdeck: painted(deckPlate, [128, 128], { color: '#C9CDCF', rough: 0.8, metal: 0.2, metre: true }),
    bunk: std(QUARTERS.bunk, { rough: 0.6, metal: 0 }),
    hatch: std(QUARTERS.hatch, { rough: 0.5, metal: 0.1 }),
    hatchRing: std(QUARTERS.hatchRing, { rough: 0.5, metal: 0.2 }),
    hdeck: painted(deckPlate, [128, 128], { rough: 0.8, metal: 0.25, metre: true }),
    roller: std(HOLD.roller, { rough: 0.35, metal: 0.7 }),
    ring: std(HOLD.ring, { rough: 0.3, metal: 0.8 }),
    frame: std(HOLD.frame, { rough: 0.6, metal: 0.35 }),
    quilt: painted(quilt, [128, 128], { rough: 0.95, metal: 0, metre: true }),
    web: std(HOLD.web, { rough: 0.95, metal: 0 }),
    strap: std(HOLD.strap, { rough: 0.95, metal: 0 }),
    chain: std(HOLD.chain, { rough: 0.35, metal: 0.75 }),
    crate: std(HOLD.crate, { rough: 0.85, metal: 0 }),
    drum: std(HOLD.drum, { rough: 0.5, metal: 0.4 }),
    bag: std(HOLD.bag, { rough: 0.95, metal: 0 }),
    aisle: std(HOLD.aisle, { rough: 0.7, metal: 0 }),
    dark: std(PAL.dark, { rough: 0.8, metal: 0.2 }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) wear(made[name], { ...USED, ...grain });
  return made;
}

///////////////
// Painters
///////////////

// Yellow and black stripes at 45 degrees, for a master switch's housing or a hazard edge.
export function stripes(pen, w, h) {
  pen.fillStyle = COCKPIT.yellow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#141414';
  for (let k = -h; k < w + h; k += w / 2) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + w / 4, 0);
    pen.lineTo(k + w / 4 - h, h);
    pen.lineTo(k - h, h);
    pen.closePath();
    pen.fill();
  }
}

// A locker door: white, its latch, a small label and two blue fastener patches.
export function lockerFace(pen, w, h) {
  pen.fillStyle = QUARTERS.locker;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = QUARTERS.lockerEdge;
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#9AA2A4';
  pen.fillRect(w * 0.42, h * 0.08, w * 0.16, h * 0.08);
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(w * 0.3, h * 0.42, w * 0.4, h * 0.14);
  pen.fillStyle = '#5A6266';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * (0.33 + i * 0.09), h * 0.47, w * 0.06, h * 0.03);
  pen.fillStyle = QUARTERS.velcro;
  pen.fillRect(w * 0.08, h * 0.72, w * 0.12, h * 0.12);
  pen.fillRect(w * 0.8, h * 0.72, w * 0.12, h * 0.12);
}

// One metre of deck plate: grey, the seams of its plates, a few scuffs.
export function deckPlate(pen, w, h) {
  pen.fillStyle = '#6A7176';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5054';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
  pen.strokeRect(1, 1, w / 2 - 1, h - 2);
  pen.fillStyle = '#7F868A';
  for (let i = 0; i < 6; i += 1) pen.fillRect(hash(i) * w, hash(i + 9) * h, w * 0.18 * hash(i + 3), 1.5);
  pen.fillStyle = '#3E4447';
  for (const [x, y] of [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92], [0.5, 0.08], [0.5, 0.92]]) {
    pen.beginPath();
    pen.arc(x * w, y * h, 2.2, 0, TAU);
    pen.fill();
  }
}

// One metre of quilted lining: grey cushions stitched in diamonds.
export function quilt(pen, w, h) {
  pen.fillStyle = HOLD.quilt;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#7D8483';
  pen.lineWidth = 2;
  for (let k = -w; k <= w * 2; k += w / 4) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
  pen.fillStyle = '#B7BCBA';
  for (let x = 0; x < 4; x += 1) for (let y = 0; y < 4; y += 1) pen.fillRect(((x + 0.5) * w) / 4 - 1, ((y + 0.5) * h) / 4 - 1, 2, 2);
}

export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const STENCIL = '"DIN Condensed", "Arial Narrow", sans-serif';

// Lettering laid on a sign: `lines` of [text, size as a share of the height, colour], centred.
export function lettering(lines, o = {}) {
  return (pen, w, h) => {
    if (o.back) {
      pen.fillStyle = o.back;
      pen.fillRect(0, 0, w, h);
    }
    let y = h * (o.top ?? 0.5 - (lines.length - 1) * 0.22);
    for (const [words, size, color] of lines) {
      pen.fillStyle = color;
      pen.font = `${o.weight ?? 700} ${Math.round(h * size)}px ${o.face ?? STENCIL}`;
      pen.textAlign = o.align ?? 'center';
      pen.textBaseline = 'middle';
      pen.fillText(words, o.align === 'left' ? w * 0.04 : w / 2, y);
      y += h * size * 1.25;
    }
  };
}

// The trader's house mark: a mint ring round a pale diamond with a ray's tail, on a clear ground.
export function houseMark(pen, w, h) {
  const r = Math.min(w, h) * 0.46;
  pen.strokeStyle = PAL.accent;
  pen.lineWidth = r * 0.14;
  pen.beginPath();
  pen.arc(w / 2, h / 2, r * 0.88, 0, TAU);
  pen.stroke();
  pen.fillStyle = '#E8EEEA';
  pen.beginPath();
  pen.moveTo(w / 2, h / 2 - r * 0.5);
  pen.lineTo(w / 2 + r * 0.62, h / 2 + r * 0.05);
  pen.lineTo(w / 2, h / 2 + r * 0.3);
  pen.lineTo(w / 2 - r * 0.62, h / 2 + r * 0.05);
  pen.closePath();
  pen.fill();
  pen.lineWidth = r * 0.06;
  pen.strokeStyle = '#E8EEEA';
  pen.beginPath();
  pen.moveTo(w / 2, h / 2 + r * 0.3);
  pen.lineTo(w / 2, h / 2 + r * 0.72);
  pen.stroke();
}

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

// A heap of triangles for one material, made into one mesh at the end. `ends` keeps where its rods
// and bars stop, so that a room's mesh can close the corners where two of them meet (elbows).
export function bin() {
  return { position: [], normal: [], uv: [], ends: [] };
}

// One flat piece through four corners, turned to face `facing`; normals per corner if given.
export function quad(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], normals = null) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals ? normals[k] : dot(n, facing) >= 0 ? n : [-n[0], -n[1], -n[2]]));
    into.uv.push(...uvs[k]);
  }
}

// One triangle, facing `facing`; normals per corner if given.
export function tri(into, a, b, c, facing, normals = null) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  const corners = [a, b, c];
  for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals ? normals[k] : flip ? [-n[0], -n[1], -n[2]] : n));
    into.uv.push(0, 0);
  }
}

// The narrowest part whose edges are eased, in metres, the narrowest when it is a flat strip (more
// than twice as wide as it is thick), and the most an edge is eased by.
const EASED = { least: 0.02, strip: 0.036, most: 0.014 };

// How far the edges of a box of these half sizes are eased.
function easeOf(half) {
  const [thin, wide] = half.map((x) => 2 * Math.abs(x)).sort((a, b) => a - b);
  return thin < (wide > 2 * thin ? EASED.strip : EASED.least) ? 0 : Math.min(EASED.most, thin * 0.28);
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off
// ('+u', '-u', '+v', '-v', '+w', '-w'). Its edges are eased where two faces meet: a narrow face
// between them that takes its normals from both, so the light rolls round the edge. An edge beside
// a face left off stays where it was, and so do the edges round the ends in `square`, where one
// length runs on into the next. Slivers and thin flat strips are left sharp (EASED).
export function block(into, c, axes, half, skip = [], square = []) {
  const way = axes.map(unit);
  const ease = easeOf(half);
  const name = (axis, side) => (side > 0 ? '+' : '-') + 'uvw'[axis];
  const kept = (axis, side) => !skip.includes(name(axis, side));
  const soft = (axis, side) => ease > 0 && kept(axis, side) && !square.includes(name(axis, side));
  const out = (axis, side) => way[axis].map((x) => x * side);
  // The corner `s` (a side along each axis) as the face on `axis` has it: drawn in along the other
  // two by the ease of the edges it ends.
  const corner = (axis, s) => {
    const along = s.map((side, k) => side * (half[k] - (k !== axis && soft(axis, s[axis]) && soft(k, side) ? ease : 0)));
    return [0, 1, 2].map((d) => c[d] + along[0] * way[0][d] + along[1] * way[1][d] + along[2] * way[2][d]);
  };
  const signs = (axis, side, other, a, third, b) => {
    const s = [0, 0, 0];
    s[axis] = side;
    s[other] = a;
    s[third] = b;
    return s;
  };
  const turns = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let axis = 0; axis < 3; axis += 1) {
    const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of [1, -1]) {
      if (!kept(axis, side)) continue;
      const facing = out(axis, side);
      // The picture lies on a face from its first corner, along whichever edge runs with the first turn.
      const uvs = turns.map(([a, b]) => (side > 0 ? [(a + 1) / 2, (b + 1) / 2] : [(b + 1) / 2, (a + 1) / 2]));
      quad(into, turns.map(([a, b]) => corner(axis, signs(axis, side, p, a, q, b))), facing, uvs);
      // The eased edge between this face and the next axis's, on both its sides.
      for (const a of [1, -1]) {
        if (!soft(axis, side) || !soft(p, a)) continue;
        const ends = [-1, 1].map((b) => signs(axis, side, p, a, q, b));
        const beside = out(p, a);
        quad(into, [corner(axis, ends[0]), corner(axis, ends[1]), corner(p, ends[1]), corner(p, ends[0])], unit(facing.map((x, d) => x + beside[d])), [[0.5, 0.02], [0.5, 0.98], [0.5, 0.98], [0.5, 0.02]], [facing, facing, beside, beside]);
      }
    }
  }
  // And the small face where three eased edges meet.
  if (!ease) return;
  for (const i of [1, -1]) for (const j of [1, -1]) for (const k of [1, -1]) {
    const s = [i, j, k];
    if (!s.every((side, axis) => soft(axis, side))) continue;
    const normals = s.map((side, axis) => out(axis, side));
    tri(into, corner(0, s), corner(1, s), corner(2, s), unit([0, 1, 2].map((d) => normals[0][d] + normals[1][d] + normals[2][d])), normals);
  }
}

// The same, square to the ship: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// The two ends of a length from a to b noted in its heap: where each is, the way it points, and its
// outline there, each point as its place off the middle and its normal.
function stops(into, a, b, along, outline, thick) {
  into.ends?.push({ into, at: a, out: along.map((x) => -x), outline, thick }, { into, at: b, out: along, outline, thick });
}

// A round rod from a to b, with `sides` faces, and never fewer than eight on one thick
// enough to see, or twelve on a stout one. With `round` its two ends are closed and domed.
export function rod(into, a, b, radius, sides = 6, round = false) {
  if (radius >= 0.005) sides = Math.max(radius < 0.03 ? 8 : 12, sides);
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
    if (!round) continue;
    for (const [end, s, from, to] of [[a, -1, 0, 3], [b, 1, 1, 2]]) {
      const way = axis.map((x) => x * s);
      tri(into, end.map((x, d) => x + way[d] * radius * 0.45), corners[from], corners[to], way, [way, ring[0], ring[1]]);
    }
  }
  if (round) return;
  stops(into, a, b, axis, Array.from({ length: sides }, (_, i) => {
    const t = (i / sides) * TAU;
    const out = [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    return [out.map((x) => x * radius), out];
  }), radius);
}

// A flat bar of width `w` and depth `d` from a to b, its depth along `up`.
export function bar(into, a, b, w, d, up = [0, 1, 0]) {
  const along = unit(sub(b, a));
  const across = unit(cross(along, up));
  const top = cross(across, along);
  const mid = [0, 1, 2].map((k) => (a[k] + b[k]) / 2);
  block(into, mid, [across, top, along], [w / 2, d / 2, Math.hypot(...sub(b, a)) / 2], [], ['+w', '-w']);
  const ease = easeOf([w / 2, d / 2, Infinity]);
  const point = (i, j, n) => [[0, 1, 2].map((k) => across[k] * i + top[k] * j), n];
  const outline = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([i, j]) => {
    const beside = across.map((x) => x * i);
    const over = top.map((x) => x * j);
    const two = [point((i * w) / 2, j * (d / 2 - ease), beside), point(i * (w / 2 - ease), (j * d) / 2, over)];
    return i === j ? two : two.reverse();
  });
  stops(into, a, b, along, outline, Math.min(w, d) / 2);
}

// The corner where two rods or two bars of one heap meet at an angle, closed: each stops square, so
// the outside of the bend stands open like a book. The one's outline is turned round the meeting
// point until it lies on the other's, in a step for every thirty degrees or so. The inside of the bend is
// buried in both and left out. Thin ones turn in fewer steps.
const MET = { near: 0.7, straight: 0.985, fold: 0.9, turn: Math.PI / 6, thin: 0.012 };
function elbows(ends) {
  for (let i = 1; i < ends.length; i += 1) {
    for (let j = 0; j < i; j += 1) {
      const [one, two] = ends[i].thick >= ends[j].thick ? [ends[i], ends[j]] : [ends[j], ends[i]];
      const bend = dot(one.out, two.out);
      if (bend > MET.fold || bend < -MET.straight || Math.hypot(...sub(one.at, two.at)) > MET.near * one.thick) continue;
      const axis = unit(cross(two.out, one.out));
      const whole = Math.acos(Math.max(-1, Math.min(1, -bend)));
      const turned = (v, t) => {
        const beside = cross(axis, v);
        const along = dot(axis, v) * (1 - Math.cos(t));
        return v.map((x, k) => x * Math.cos(t) + beside[k] * Math.sin(t) + axis[k] * along);
      };
      const way = dot(turned(one.out, whole), two.out) < dot(turned(one.out, -whole), two.out) ? whole : -whole;
      const outside = unit([0, 1, 2].map((k) => one.out[k] + two.out[k]));
      const steps = Math.max(1, Math.round(whole / (MET.turn * (one.thick < MET.thin ? 1.5 : 1))));
      one.outline.forEach(([p, n], k) => {
        let [q, m] = one.outline[(k + 1) % one.outline.length];
        const [from, to] = [dot(p, outside), dot(q, outside)];
        if (Math.max(from, to) < 1e-4 || Math.hypot(...sub(p, q)) < 1e-6) return;
        // A side that crosses the hinge line is cut at it, where the turn leaves it in place.
        const cut = (a, b) => a.map((x, d) => x + ((b[d] - x) * from) / (from - to));
        if (from < 0) [p, n] = [cut(p, q), unit(cut(n, m))];
        else if (to < 0) [q, m] = [cut(p, q), unit(cut(n, m))];
        for (let s = 0; s < steps; s += 1) {
          const [t, u] = [(way * s) / steps, (way * (s + 1)) / steps];
          const normals = [turned(n, t), turned(m, t), turned(m, u), turned(n, u)];
          const four = [turned(p, t), turned(q, t), turned(q, u), turned(p, u)].map((v) => v.map((x, d) => x + one.at[d]));
          const facing = unit([0, 1, 2].map((d) => normals[0][d] + normals[1][d] + normals[2][d] + normals[3][d]));
          // Where one end of the side is on the hinge line the piece is a triangle.
          const still = (a, b) => Math.hypot(...sub(four[a], four[b])) < 1e-6;
          if (still(0, 3)) tri(one.into, four[0], four[1], four[2], facing, normals.slice(0, 3));
          else if (still(1, 2)) tri(one.into, four[0], four[1], four[3], facing, [normals[0], normals[1], normals[3]]);
          else quad(one.into, four, facing, undefined, normals);
        }
      });
    }
  }
}

// Whether `parent` is part of a room (stock.js zones), not of the hull or of what stands by it.
function aboard(parent) {
  for (let at = parent; at; at = at.parent) if (at.userData.zone) return true;
  return false;
}

// Flat faces that turn a little from one to the next (a hoop, a hatch's ring, a drum, a sack)
// shaded as one curve; faces given their own normals keep them.
function curved(geometry) {
  const given = geometry.attributes.normal.array;
  smoothed(geometry, 0.7);
  const { normal } = geometry.attributes;
  for (let i = 0; i < given.length; i += 9) {
    if ([0, 1, 2].some((k) => Math.abs(given[i + k] - given[i + 3 + k]) + Math.abs(given[i + k] - given[i + 6 + k]) > 1e-4)) normal.array.set(given.subarray(i, i + 9), i);
  }
}

// One mesh of everything put in `into`, or null when nothing was. A material marked metrePlate
// has its faces mapped in metres, so a plate texture keeps one scale on every part. In the rooms
// the corners where its rods and bars meet are closed (elbows; never on the hull, whose weight is held), its curves are shaded smooth and its material takes a grain (dressed).
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const inside = material.isMeshStandardMaterial && aboard(parent);
  if (inside && into.ends) elbows(into.ends);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData?.metrePlate) {
    const uvs = into.uv;
    for (let i = 0; i < into.position.length / 3; i += 1) {
      const j = i * 3;
      const [nx, ny, nz] = into.normal.slice(j, j + 3).map(Math.abs);
      const flat = ny > Math.max(nx, nz);
      uvs[i * 2] = into.position[j + (nx > nz && !flat ? 2 : 0)];
      uvs[i * 2 + 1] = into.position[j + (flat ? 2 : 1)];
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  if (inside) {
    curved(geometry);
    dressed(material);
  }
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// A surface from a grid of points (rows of columns), each quad facing away from `inside`, a point
// it is seen from the far side of, or along `facing` when that is an array of normals per point.
// For a skin lofted from plan.js's measures.
export function sheet(into, rows, inside) {
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < rows[i].length - 1; j += 1) {
      const a = rows[i][j];
      const b = rows[i][j + 1];
      const c = rows[i + 1][j + 1];
      const d = rows[i + 1][j];
      const mid = [0, 1, 2].map((k) => (a[k] + b[k] + c[k] + d[k]) / 4);
      quad(into, [a, b, c, d], unit(sub(mid, inside(mid))));
    }
  }
}

// A plain room for a part not built yet (a stub): its floor, its lining overhead, its two side
// walls, and each end wall in two leaves either side of a gap `gap` wide for the doorway, each a
// mesh of its own. `x` and `z` are the room's [low, high]; `roof` false leaves the top open.
export function shell(parent, x, z, floor, top, s, gap = 0.9, roof = true) {
  const [x0, x1] = x;
  const [z0, z1] = z;
  const wide = x1 - x0;
  const long = z1 - z0;
  const tall = top - floor;
  const piece = (material, w, h, d, cx, cy, cz) => {
    const into = bin();
    cube(into, w, h, d, cx, cy, cz);
    return mesh(parent, into, material);
  };
  piece(s.floor, wide, 0.04, long, (x0 + x1) / 2, floor - 0.02, (z0 + z1) / 2);
  if (roof) piece(s.wall, wide, 0.04, long, (x0 + x1) / 2, top + 0.02, (z0 + z1) / 2);
  for (const side of [x0, x1]) piece(s.wall, 0.04, tall, long, side, floor + tall / 2, (z0 + z1) / 2);
  const leaf = Math.max(0.02, (wide - gap) / 2);
  for (const end of [z0, z1]) {
    for (const [lo, hi] of [[x0, x0 + leaf], [x1 - leaf, x1]]) piece(s.wall, hi - lo, tall, 0.04, (lo + hi) / 2, floor + tall / 2, end);
  }
}

// An unseen box round a small control, so it is easier to point at.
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
// Sessions
///////////////

// A session's state as the rest of the world shows it: its colour and its word.
export const STATE = { blocked: '#FF6B5A', done: '#8BE39A', unknown: '#FFD45A', working: '#86CBFF', idle: '#EFE3A6' };
export const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const EMPTY = ['No space yet:', 'press Shift N'];
export const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));
// A key for what a display of sessions shows, so it is redrawn only when that changes.
export const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);
// Whether a red tell-tale is lit at t: blinking about twice a second while a session waits.
export const blink = (t, cloister, phase = 0) => !!cloister && (t * 2.2 + phase) % 1 < 0.5;
