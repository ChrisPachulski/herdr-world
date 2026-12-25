// What the star chart room's joiner and brass founder made more than once: moulded lengths, frames,
// stars in relief, labels one can read, drawers with their pulls, plan chests, ladders that run on a rail.
import { THREE, std, canvasTex } from './kit.js';
import { TAU, SERIF, hash, turned, slab, board, bar, bent, cell } from './starry.js';
import { gallifreyan } from '../../kit.js';
import { chart } from './starcharts-scrolls.js';

export const INK = '#33200E';
export const PALE = ['#F0E0D2', '#D6C4B6', '#E6D2C2', '#C8B6AA'];
// The edge of a shelf or an upright, w by h, with the two faces that run `deep` back from it.
export function rim(w, h, deep, across = false) {
  const face = flat(w, h).translate(0, 0, deep), long = across ? w : h, off = across ? h / 2 : w / 2;
  const sides = [-1, 1].map((e) => { const g = across ? flat(long, deep).rotateX(-e * Math.PI / 2) : flat(deep, long).rotateY(e * Math.PI / 2); return g.translate(across ? 0 : e * off, across ? e * off : 0, deep / 2); });
  const made = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) made.setAttribute(name, new THREE.Float32BufferAttribute([face, ...sides].flatMap((g) => [...g.toNonIndexed().attributes[name].array]), name === 'uv' ? 2 : 3));
  if (across) { const uv = made.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i), uv.getX(i)); }
  return made;
}
export const touch = (place, own, x, y, z, w, d, turn = 0) => place.put(own.touch, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), [x, y + 0.0015, z], [0, turn, 0]);
// A flat face w by h whose texture runs in metres from its middle.
export const flat = (w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, (uv.getX(i) - 0.5) * w, (uv.getY(i) - 0.5) * h); return g; };
// A bevelled frame round an opening w by h: `section` [[out, proud], ...] from its inner edge.
export function moulded(w, h, section) {
  const position = [], normal = [], uv = [], index = [];
  for (const [nx, ny, high, wide] of [[0, 1, h / 2, w / 2], [0, -1, h / 2, w / 2], [1, 0, w / 2, h / 2], [-1, 0, w / 2, h / 2]]) for (let j = 0; j + 1 < section.length; j += 1) {
    const [s0, n0] = section[j], [s1, n1] = section[j + 1], long = Math.hypot(s1 - s0, n1 - n0), lean = -(n1 - n0) / long, up = (s1 - s0) / long;
    const at = position.length / 3;
    for (const [e, s, z] of [[-1, s0, n0], [1, s0, n0], [1, s1, n1], [-1, s1, n1]]) {
      const along = e * (wide + s);
      position.push(nx * (high + s) - ny * along, ny * (high + s) + nx * along, z);
      normal.push(nx * lean, ny * lean, up); uv.push(s, along);
    }
    // Wound so that its front looks out.
    index.push(at, at + 2, at + 1, at, at + 3, at + 2);
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  return made;
}
// A star of n points in relief, its middle raised to h.
export function starry(n, R, r, h, turn = 0) {
  const position = [], normal = [], uv = [];
  const spot = (k) => { const a = turn + (k / (n * 2)) * TAU, q = k % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q, 0]; };
  for (let k = 0; k < n * 2; k += 1) {
    const a = spot(k + 1), b = spot(k), m = new THREE.Vector3(...a).cross(new THREE.Vector3(...b)).normalize();
    const side = new THREE.Vector3(b[0] - 0, b[1] - 0, -h).cross(new THREE.Vector3(a[0], a[1], -h)).multiplyScalar(-1).normalize();
    if (side.z < 0) side.multiplyScalar(-1);
    position.push(0, 0, h, ...a, ...b);
    for (let j = 0; j < 3; j += 1) { normal.push(side.x, side.y, side.z); uv.push(position[position.length - 9 + j * 3], position[position.length - 8 + j * 3]); }
  }
  // Wound to face out along +z.
  for (let i = 0; i < position.length; i += 9) {
    const [ax, ay, , bx, by, , cx, cy] = position.slice(i, i + 9);
    if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0) for (let j = 0; j < 3; j += 1) { [position[i + 3 + j], position[i + 6 + j]] = [position[i + 6 + j], position[i + 3 + j]]; }
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return made;
}
// A ring lying on the wall, r0 to r1, its section [[out, proud], ...] turned.
export const ringed = (section, segs = 64) => turned(section, segs).rotateX(Math.PI / 2);
// A length of moulding along x, `long` of it, middle at 0: its section [[z, y], ...] from the top of its
// back round its face to the foot of its back, gentle bends smooth and sharp ones sharp, the grain along it.
export function run(section, long, soft = 0.72) {
  const position = [], normal = [], uv = [], n = section.length - 1, ways = [];
  for (let i = 0; i < n; i += 1) { const dz = section[i + 1][0] - section[i][0], dy = section[i + 1][1] - section[i][1], l = Math.hypot(dz, dy) || 1; ways.push([-dy / l, dz / l, l]); }
  const mid = (a, b) => { if (!a || !b || a[0] * b[0] + a[1] * b[1] < soft) return null; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
  const shut = Math.hypot(section[0][0] - section[n][0], section[0][1] - section[n][1]) < 1e-6;
  let u = 0;
  ways.forEach((w, i) => {
    const a = mid(ways[i - 1] ?? (shut ? ways[n - 1] : null), w) ?? w, b = mid(w, ways[i + 1] ?? (shut ? ways[0] : null)) ?? w, [z0, y0] = section[i], [z1, y1] = section[i + 1];
    for (const [x, z, y, m, s] of [[-1, z0, y0, a, u], [-1, z1, y1, b, u + w[2]], [1, z1, y1, b, u + w[2]], [-1, z0, y0, a, u], [1, z1, y1, b, u + w[2]], [1, z0, y0, a, u]]) { position.push((x * long) / 2, y, z); normal.push(0, m[1], m[0]); uv.push(s, (x * long) / 2); }
    u += w[2];
  });
  const made = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) made.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return made;
}
// The same stood upright: y along it, its section's second measure across.
export const upright = (section, long, soft) => run(section, long, soft).rotateZ(Math.PI / 2);

// Paper lying in a pile, w by h by d, its face at z = 0: the cut edges ruled with leaves, the top plain.
export function ream(w, h, d) {
  const X = w / 2, position = [], normal = [], uv = [], blank = [0, 0.5 / 64 / 26];
  for (const [p, n] of [[[[-X, 0, 0], [X, 0, 0], [X, h, 0], [-X, h, 0]], [0, 0, 1]], [[[-X, h, 0], [X, h, 0], [X, h, -d], [-X, h, -d]], [0, 1, 0]], [[[-X, 0, -d], [-X, 0, 0], [-X, h, 0], [-X, h, -d]], [-1, 0, 0]], [[[X, 0, 0], [X, 0, -d], [X, h, -d], [X, h, 0]], [1, 0, 0]]]) for (const j of [0, 1, 2, 0, 2, 3]) { position.push(...p[j]); normal.push(...n); uv.push(...(n[1] ? blank : [n[0] ? p[j][2] : p[j][0], p[j][1]])); }
  const made = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) made.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return made;
}

///////////////
// What is written
///////////////

// Where the charts are of, in our own words, as whoever filed them had it.
const NAMED = ['Kasterborous', 'Gallifrey, before', 'Mutter’s Spiral', 'Medusa Cascade', 'Skaro. Do not', 'Mondas', 'Telos, the tombs', 'Sontar', 'Raxacoricofallapatorius', 'Clom (why?)', 'The Ood Sphere', 'New Earth', 'Old Earth, all of it', 'Karn', 'Woman Wept', 'San Helios', 'Midnight: stay in', 'Krop Tor', 'Messaline', 'Pyrovillia, lost', 'Adipose III', 'Shadow Proclam.', 'Malcassairo', 'Vortis', 'Barcelona (dogs)', 'Felspoon', 'Poosh, no moon', 'Jahoo', 'Shallacatop', 'Argolis', 'Peladon', 'Metebelis III', 'Draconia', 'Androzani, both', 'Logopolis', 'Traken, was', 'Zygor', 'Isop Galaxy', 'Acteon', 'Horsehead Neb.', 'Andromeda', 'Orion’s Arm', 'Arcadia, fell', 'Dark places', 'The Rift, Cardiff', 'Tides of Time', 'Unfiled', 'Here be nothing'].filter((_, k) => k !== 14 && k !== 27);
const BAYS = [['I', 'THE NEAR SKIES'], ['II', 'THE SPIRAL ARMS'], ['III', 'OTHER GALAXIES'], ['IV', 'SKIES NO LONGER THERE']];
const TAGS = [['mended', '1599'], ['see also', 'Cetus'], ['wet: dry', 'flat'], ['wrong', 'way up'], ['27 worlds', 'missing'], ['Donna’s', 'copy'], ['not to', 'scale'], ['RETURN', 'to Virgil']];
export const ATLAS = 1024;
export function written(pen, w, h) {
  const HANDS = ['italic 600 33px ' + SERIF, '600 30px "American Typewriter", "Courier New", monospace', '700 38px "Snell Roundhand", "Apple Chancery", ' + SERIF, '600 28px ' + SERIF];
  const fit = (words, x, y, wide) => { const m = pen.measureText(words).width || 1, k = Math.min(1, wide / m); pen.save(); pen.translate(x, y); pen.scale(k, 1); pen.fillText(words, 0, 0); pen.restore(); };
  const stains = (x, y, a, b, seed) => { for (let j = 0; j < 9; j += 1) { const r = 5 + hash(seed + j) * 26, sx = x + hash(seed * 3 + j) * a, sy = y + hash(seed * 5 + j) * b, g = pen.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, 'rgba(110,64,20,0.2)'); g.addColorStop(1, 'rgba(110,64,20,0)'); pen.fillStyle = g; pen.fillRect(x, y, a, b); } };
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  NAMED.forEach((words, k) => {
    const x = (k % 4) * 256, y = Math.floor(k / 4) * 64;
    pen.fillStyle = ['#EADCB4', '#DDCA9A', '#F2E8CE', '#E2D0A2', '#D2BE92'][k % 5]; pen.fillRect(x, y, 256, 64);
    stains(x, y, 256, 64, k * 7 + 1);
    pen.strokeStyle = ['#7A2A1C', '#2A3E62', '#6A4A20'][k % 3]; pen.lineWidth = 2; pen.strokeRect(x + 5, y + 5, 246, 54); pen.lineWidth = 0.8; pen.strokeRect(x + 9, y + 9, 238, 46);
    pen.fillStyle = ['#7A2A1C', '#2A3E62', '#6A4A20'][k % 3]; pen.font = '700 17px ' + SERIF; fit(String(k * 7 + 3), x + 30, y + 34, 30);
    pen.fillStyle = ['#2A170A', '#1C2440', '#33200E'][k % 3]; pen.font = HANDS[(k * 3 + (k >> 2)) % 4]; fit(words, x + 145, y + 34, 190);
  });
  // Plates of brass, one to a bay, cut deep and filled with black.
  BAYS.forEach(([number, words], k) => {
    const x = (k % 2) * 512, y = 768 + Math.floor(k / 2) * 64, g = pen.createLinearGradient(x, y, x, y + 64);
    for (const [q, tone] of [[0, '#F6E2AE'], [0.5, '#D8B46C'], [1, '#B8904A']]) g.addColorStop(q, tone);
    pen.fillStyle = g; pen.fillRect(x, y, 512, 64); stains(x, y, 512, 64, k * 11 + 60);
    pen.strokeStyle = '#3A220C'; pen.lineWidth = 2.4; pen.strokeRect(x + 8, y + 8, 496, 48);
    for (const [dy, tone] of [[1.6, 'rgba(255,244,206,0.8)'], [0, '#24140A']]) { pen.fillStyle = tone; pen.font = '700 34px ' + SERIF; fit(number, x + 48, y + 34 + dy, 60); pen.font = '700 29px ' + SERIF; fit(words, x + 286, y + 34 + dy, 390); }
    for (const sx of [16, 496]) { pen.fillStyle = '#6A4418'; pen.beginPath(); pen.arc(x + sx, y + 32, 4, 0, TAU); pen.fill(); }
  });
  {
    // The glazed case's own plate, where two cards would have been.
    const g = pen.createLinearGradient(0, 704, 0, 768); for (const [q, tone] of [[0, '#F6E2AE'], [0.5, '#D8B46C'], [1, '#B8904A']]) g.addColorStop(q, tone);
    pen.fillStyle = g; pen.fillRect(512, 704, 512, 64); stains(512, 704, 512, 64, 171); pen.strokeStyle = '#3A220C'; pen.lineWidth = 2.4; pen.strokeRect(520, 712, 496, 48);
    for (const [dy, tone] of [[1.6, 'rgba(255,244,206,0.8)'], [0, '#24140A']]) { pen.fillStyle = tone; pen.font = '700 33px ' + SERIF; fit('SKIES KEPT UNDER GLASS', 768, 738 + dy, 462); }
  }
  TAGS.forEach(([a, b], k) => {
    const x = (k % 4) * 128, y = 896 + Math.floor(k / 4) * 64;
    pen.fillStyle = ['#D8BE88', '#E8D8AE', '#C8A870', '#EFE4C6'][k % 4]; pen.fillRect(x, y, 128, 64); stains(x, y, 128, 64, k * 5 + 90);
    pen.fillStyle = '#5A3010'; pen.beginPath(); pen.arc(x + 64, y + 7, 4, 0, TAU); pen.fill();
    pen.fillStyle = k % 3 ? '#24180E' : '#8A1E12'; pen.font = 'italic 600 21px ' + SERIF; fit(a, x + 64, y + 26, 116); fit(b, x + 64, y + 48, 116);
  });
  // How a drawer's side meets its front: pale tails let into dark.
  pen.fillStyle = '#7A4A2A'; pen.fillRect(512, 896, 256, 128);
  for (let k = 0; k < 60; k += 1) { pen.fillStyle = 'rgba(40,18,8,' + 0.25 * hash(k) + ')'; pen.fillRect(512, 896 + hash(k * 3) * 128, 256, 1.5); }
  for (let k = 0; k < 4; k += 1) { const y = 896 + k * 32; pen.fillStyle = '#D2A06A'; pen.beginPath(); pen.moveTo(512, y + 5); pen.lineTo(566, y + 1); pen.lineTo(566, y + 27); pen.lineTo(512, y + 23); pen.fill(); pen.strokeStyle = '#2E1608'; pen.lineWidth = 1.6; pen.stroke(); }
  // The slip that stands where something was.
  pen.fillStyle = '#F2E8CC'; pen.fillRect(768, 896, 256, 128); stains(768, 896, 256, 128, 131);
  pen.strokeStyle = '#8A1E12'; pen.lineWidth = 3; pen.strokeRect(776, 904, 240, 112);
  pen.fillStyle = '#8A1E12'; pen.font = '700 27px ' + SERIF; fit('TAKEN', 896, 926, 200);
  pen.fillStyle = '#1C2440'; pen.font = 'italic 25px "Snell Roundhand", "Apple Chancery", ' + SERIF; fit('one sky, by me,', 896, 960, 210); fit('back by last Tuesday', 896, 988, 210);
  pen.textBaseline = 'alphabetic';
}
// A flat piece w by h showing the atlas from [x, y] for [a, b], in its own pixels.
// Turned with every side asked for, for small things seen from a hand's breadth.
export const fine = (profile, segs) => turned(profile, segs, 0, TAU - 1e-9);
const shown = (w, h, x, y, a, b) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, (x + 1.5 + uv.getX(i) * (a - 3)) / ATLAS, 1 - (y + b - 1.5 - uv.getY(i) * (b - 3)) / ATLAS); return g; };
export const carded = (w, h, k) => { const n = ((Math.floor(k) % 46) + 46) % 46; return shown(w, h, (n % 4) * 256, Math.floor(n / 4) * 64, 256, 64); };
export const bayed = (w, h, k) => shown(w, h, (k % 2) * 512, 768 + Math.floor(k / 2) * 64, 512, 64);
export const titled = (w, h) => shown(w, h, 512, 704, 512, 64);
export const tagged = (w, h, k) => shown(w, h, (k % 4) * 128, 896 + (Math.floor(k / 4) % 2) * 64, 128, 64);
export const slipped = (w, h) => shown(w, h, 768, 896, 256, 128);
export const tailed = (w, h) => shown(w, h, 512, 896, 256, 128);
// A card in a brass holder, w by h, its back at the place's own z = 0.
export function held(place, { f, own }, w, h, k, at, { near = true } = {}) {
  const c = place.on(at);
  if (near) c.put(f.brass, moulded(w, h, [[-0.001, 0.0012], [0.003, 0.004], [0.0066, 0]]));
  else c.put(f.brass, new THREE.PlaneGeometry(w + 0.012, h + 0.012), [0, 0, 0.0008]);
  c.put(own.card, carded(w, h, k), [0, 0, near ? 0.0012 : 0.0018], [0, 0, 0], 1, ['#FFFFFF', '#F0E4CC', '#E4D4B4'][k % 3]);
}

///////////////
// Drawers
///////////////

// A pull like half a shell: a hood of cast brass on its plate, open beneath for the fingers.
function shell(rx = 0.043, ry = 0.021, rz = 0.021, across = 8, down = 4) {
  const position = [], normal = [], uv = [], index = [];
  for (let j = 0; j <= down; j += 1) for (let i = 0; i <= across; i += 1) {
    const a = Math.PI * (1 - i / across), b = ((j / down) * Math.PI) / 2, x = Math.cos(a), s = Math.sin(a), y = s * Math.cos(b), z = s * Math.sin(b);
    const lip = j === down ? 1.06 : 1;
    position.push(rx * x * lip, ry * y - (j === down ? 0.0015 : 0), rz * z * lip);
    const n = new THREE.Vector3(x / rx, y / ry + 6, z / rz).normalize(); normal.push(n.x, n.y, n.z); uv.push(i * 0.012, j * 0.012);
  }
  for (let j = 0; j < down; j += 1) for (let i = 0; i < across; i += 1) { const a = j * (across + 1) + i, b = a + across + 1; if (i) index.push(a, b, a + 1); if (i < across - 1) index.push(b, b + 1, a + 1); }
  const made = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) made.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  made.setIndex(index);
  return made;
}
const PULLS = [shell(), shell(0.043, 0.021, 0.021, 6, 2)], PLATE = slab(0.1, 0.034, 0.0024, 0.0024);
export function pull(place, f, at, near = true, size = 1, tint = '#FFFFFF') {
  place.put(f.brass, PLATE, at, [0, 0, 0], size, tint);
  place.put(f.brass, PULLS[near ? 0 : 1], [at[0], at[1] - 0.006 * size, at[2] + 0.002 * size], [0, 0, 0], size, tint);
}
const WORN = ['#FFFFFF', '#E8D0B0', '#FFF2DC', '#D8BC98'];
// A drawer's front on a face at z, standing proud: a bead run round it, pulls, a card in its frame; drawn
// out by `out`, with its own dovetailed sides and what lies in it.
export function drawer(place, at, w, h, x, y, z, k, { out = 0, cups = 2, near = true, charts = true } = {}) {
  const { f, own } = at;
  const tint = new THREE.Color(PALE[Math.floor(hash(k * 3.3) * 4)]).multiplyScalar(0.94 + hash(k * 7.1) * 0.46);
  place.put(f.walnut, slab(w, h, 0.022, 0.006, 1, true), [x, y, z + out], [0, 0, 0], 1, tint);
  const face = z + out + 0.022;
  if (near) place.put(f.walnut, moulded(w - 0.03, h - 0.03, [[-0.002, 0], [0.001, 0.0045], [0.005, 0.0045], [0.008, 0]]), [x, y, face], [0, 0, 0], 1, new THREE.Color('#FFE8CC').multiplyScalar(1.1));
  // A hand's darker patch about each pull, where nine hundred years have taken hold of it.
  for (const s of cups > 1 ? [-1, 1] : [0]) pull(place, f, [x + s * w * 0.29, y + (cups > 1 ? 0.004 : -h * 0.1), face], near, cups > 1 ? Math.min(1.15, (h - 0.02) / 0.09) : 1.1, WORN[(k * 3 + s + 1) % 4]);
  const cy = cups > 1 ? y : y + h * 0.24;
  held(place, at, near ? 0.118 : 0.1, near ? 0.0295 : 0.03, k, [x, cy, face], { near });
  if (!out) return;
  const base = y - h / 2 + 0.012, deep = out + 0.02;
  for (const s of [-1, 1]) {
    const sx = x + s * (w / 2 - 0.016);
    place.put(f.walnut, new THREE.BoxGeometry(0.014, h * 0.82, deep), [sx, y - h * 0.05, z + out - deep / 2], [0, 0, 0], 1, '#FFE6CC');
    place.put(own.card, tailed(Math.min(deep, 0.16), h * 0.82), [sx + s * 0.0076, y - h * 0.05, z + out - Math.min(deep, 0.16) / 2], [0, (s * Math.PI) / 2, 0], s < 0 ? 1 : [-1, 1, -1], '#D8B8A0');
  }
  place.put(f.dark, flat(w - 0.05, deep).rotateX(-Math.PI / 2), [x, base, z + out - deep / 2], [0, 0, 0], 1, '#6A584C');
  if (!charts) return;
  // Loose sheets, a little askew, the topmost drawn and its near corner sprung, and a roll or two on them.
  const wide = w - 0.07;
  for (let q = 0; q < 5; q += 1) place.put(own.leaf, ream(wide * (0.97 - q * 0.05 * hash(k + q)), 0.004, deep * 0.9).translate(0, 0, deep * 0.45), [x + (hash(k + q * 3) - 0.5) * 0.02, base + 0.002 + q * 0.0045, z + out - deep / 2 - 0.004], [0, (hash(k * 3 + q) - 0.5) * 0.05, 0], 1, ['#D8C08C', '#F0E4C0', '#C8B078', '#8FA8B4', '#E8D8AE'][(q + k) % 5]);
  const many = Math.max(1, Math.round(wide / 0.5));
  for (let q = 0; q < many; q += 1) {
    const sw = (wide / many) * (0.86 + 0.3 * hash(k * 3 + q)), sheet = new THREE.PlaneGeometry(sw, deep * 0.88, 8, 3).rotateX(-Math.PI / 2), p = sheet.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const a = Math.max(0, p.getX(i) / sw + p.getZ(i) / deep - 0.5); p.setY(i, 0.07 * a * a + 0.0025 * Math.sin(p.getX(i) * 9 + k)); }
    sheet.computeVertexNormals();
    const other = (k * 3 + q) % 3 === 1, n = (k + q * 2) % 6;                       // now and then one of the single sheets
    place.put(other ? at.tools.sheets(at) : own.drawn, cell(sheet, other ? [(n % 3) / 3 + 0.012, (n < 3 ? 0.5 : 0) + 0.03, (n % 3 + 1) / 3 - 0.012, (n < 3 ? 1 : 0.5) - 0.04] : SPREAD[(k + q) % 4]), [x - wide / 2 + (q + 0.5) * (wide / many), base + 0.026 + ((q * 2 + k) % 3) * 0.004, z + out - deep / 2 - 0.004 - 0.03 * hash(k * 5 + q * 3)], [0, (hash(k * 7 + q) - 0.5) * 0.24, 0]);
  }
  if (h > 0.1) chart(place, own, 0.026, Math.min(0.55, w * 0.42), k + 3, [x - w * 0.36, base + 0.056, z + out * 0.45], [0, -Math.PI / 2 + 0.09, 0], { near: true, ribbon: true, kind: 0 });
}
// Parts of the two drawn charts (starcharts-wall.js opened) that a drawer shows, laid on their sides.
export const SPREAD = [[0.02, 0.05, 0.48, 0.5], [0.52, 0.5, 0.98, 0.95], [0.02, 0.5, 0.48, 0.95], [0.52, 0.05, 0.98, 0.5]];
// A plan chest w by h by deep, its drawers shallow; `open` lists those drawn out, [row, how far].
export function chest(place, at, w, h, deep, rows, seed, { cols = 1, open = [], cups = 2, near = true } = {}) {
  const { f, own } = at;
  place.put(f.dark, flat(w - 0.02, h - 0.1), [0, h / 2 + 0.03, deep - 0.014], [0, 0, 0], 1, '#6A5A50');
  for (const s of [-1, 1]) place.put(f.dark, slab(0.05, h - 0.09, deep, 0.008), [s * (w / 2 - 0.025), 0.09 + (h - 0.09) / 2, 0], [0, 0, 0], 1, '#E0CCBE');
  // Its plinth, and its top with a rounded nose and a hollow under it.
  place.put(f.dark, run([[0, 0.09], [deep, 0.09], [deep + 0.004, 0.084], [deep + 0.01, 0.07], [deep + 0.018, 0.062], [deep + 0.018, 0]], w), [0, 0, 0], [0, 0, 0], 1, '#D8C4B6');
  place.put(f.walnut, run([[0, h + 0.04], [deep + 0.034, h + 0.04], [deep + 0.046, h + 0.034], [deep + 0.05, h + 0.022], [deep + 0.046, h + 0.01], [deep + 0.034, h + 0.004], [deep + 0.026, h + 0.004], [deep + 0.022, h - 0.004], [deep + 0.012, h - 0.012], [deep, h - 0.016]], w + 0.02), [0, 0, 0], [0, 0, 0], 1, '#F4E0D0');
  const each = (h - 0.12) / rows, wide = (w - 0.1) / cols;
  for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows; r += 1) {
    const out = open.find(([a, , b = 0]) => a === r && b === c)?.[1] ?? 0;
    drawer(place, at, wide - 0.014, each - 0.012, -w / 2 + 0.05 + (c + 0.5) * wide, 0.1 + (r + 0.5) * each, deep - 0.016, seed * 17 + r * 3 + c * 29, { out, cups, near });
  }
}

///////////////
// The ladder
///////////////

// A ladder from its foot [y, z] to its head [y, z] on the rail at [y, z]: moulded rails, broad treads nosed
// with brass and worn in their middles, wheels at its foot, and at its head hooks that ride the rail.
export function ladder(place, { f, own }, foot, top, rungs, rail, wide = 0.46) {
  const long = Math.hypot(top[0] - foot[0], top[1] - foot[1]), lean = Math.atan2(top[1] - foot[1], top[0] - foot[0]), H = wide / 2;
  const lie = (y) => foot[1] + ((y - foot[0]) / (top[0] - foot[0])) * (top[1] - foot[1]);
  const mid = [(foot[0] + top[0]) / 2, (foot[1] + top[1]) / 2];
  const section = [[-0.026, 0.012], [0.026, 0.012], [0.03, 0.017], [0.037, 0.017], [0.043, 0.009], [0.044, 0], [0.043, -0.009], [0.037, -0.017], [0.03, -0.017], [0.026, -0.012], [-0.026, -0.012], [-0.03, -0.017], [-0.037, -0.017], [-0.043, -0.009], [-0.044, 0], [-0.043, 0.009], [-0.037, 0.017], [-0.03, 0.017], [-0.026, 0.012]];
  for (const s of [-1, 1]) {
    place.on([s * H, ...mid], [lean, 0, 0]).put(f.walnut, upright(section, long - 0.1), [0, 0.01, 0], [0, 0, 0], 1, '#FFE8D0');
    // Its foot: a brass shoe, a fork, a wheel with a dark tyre that rolls along the wall.
    place.put(f.brass, slab(0.048, 0.13, 0.1, 0.006), [s * H, foot[0] + 0.12, lie(foot[0] + 0.12) - 0.05], [lean, 0, 0]);
    const w = place.on([s * H, 0.046, foot[1]], [Math.PI / 2, 0, 0]);
    w.put(own.plain, turned([[0.036, -0.013], [0.043, -0.012], [0.0455, -0.006], [0.0455, 0.006], [0.043, 0.012], [0.036, 0.013]], 22), [0, 0, 0], [0, 0, 0], 1, '#1C1614');
    for (const e of [0, 1]) w.put(f.brass, turned([[0.037, 0.008], [0.034, 0.012], [0.028, 0.009], [0.013, 0.01], [0.012, 0.018], [0, 0.019]], 18), [0, 0, 0], [e * Math.PI, 0, 0]);
    for (const e of [-1, 1]) place.put(f.brass, slab(0.03, 0.075, 0.005, 0.002), [s * H, 0.072, foot[1] + e * 0.021 - 0.0025]);
    // Its head: a strap, a grooved wheel that sits on the rail, and a hook round beneath so that it cannot jump.
    const head = lie(rail[0] - 0.1);
    place.put(f.brass, slab(0.034, 0.2, 0.007, 0.003), [s * H, rail[0] - 0.1, head + 0.042], [lean, 0, 0]);
    place.put(f.brass, bent([[s * H, rail[0] - 0.02, head + 0.044], [s * H, rail[0] + 0.05, head + 0.036], [s * H, rail[0] + 0.082, rail[1] + 0.012], [s * H, rail[0] + 0.07, rail[1] - 0.026], [s * H, rail[0] + 0.02, rail[1] - 0.032], [s * H, rail[0] - 0.016, rail[1] - 0.026]], 0.0075, 14, 8));
    place.put(f.brass, turned([[0.034, -0.014], [0.034, -0.01], [0.023, -0.004], [0.023, 0.004], [0.034, 0.01], [0.034, 0.014], [0, 0.015]], 18), [s * H, rail[0] + 0.041, rail[1]], [Math.PI / 2, 0, 0]);
  }
  for (let k = 0; k < rungs; k += 1) {
    const y = foot[0] + 0.24 + (k * (top[0] - foot[0] - 0.42)) / (rungs - 1), t = place.on([0, y, lie(y)]);
    t.put(f.walnut, run([[-0.045, 0], [0.043, 0], [0.047, -0.004], [0.047, -0.018], [0.043, -0.023], [-0.045, -0.023]], wide - 0.022), [0, 0, 0], [0, 0, 0], 1, k % 3 ? '#FFDCC0' : '#E0BC9C');
    t.put(f.brass, run([[0.018, 0.0015], [0.046, 0.0022], [0.0495, -0.003], [0.0495, -0.014], [0.046, -0.016]], wide - 0.03), [0, 0, 0], [0, 0, 0], 1, WORN[k % 4]);
    for (const s of [-1, 1]) t.put(f.brass, slab(0.004, 0.034, 0.05, 0.004), [s * (H - 0.014), -0.038, -0.028]);
  }
}
// The rail a ladder runs on, from x0 to x1 at [y, z], on brackets from a face at `from` at each x given.
export function track(place, f, x0, x1, [y, z], from, brackets) {
  place.put(f.brass, bar([x0, y, z], [x1, y, z], 0.0165, 14));
  for (const [x, s] of [[x0, -1], [x1, 1]]) place.put(f.brass, turned([[0.0165, 0], [0.026, 0.004], [0.026, 0.012], [0.018, 0.018], [0.027, 0.034], [0.02, 0.052], [0, 0.058]], 14), [x, y, z], [0, 0, (-s * Math.PI) / 2]);
  for (const x of brackets) {
    place.put(f.brass, turned([[0.042, 0], [0.042, 0.005], [0.034, 0.011], [0.018, 0.014], [0.013, 0.03]], 18), [x, y - 0.045, from], [Math.PI / 2, 0, 0]);
    place.put(f.brass, bent([[x, y - 0.045, from + 0.01], [x, y - 0.056, from + (z - from) * 0.45], [x, y - 0.05, z - 0.012], [x, y - 0.02, z]], 0.0095, 8, 8));
    place.put(f.brass, turned([[0.0185, -0.014], [0.024, -0.011], [0.024, 0.011], [0.0185, 0.014]], 14), [x, y, z], [0, 0, Math.PI / 2]);
  }
}
