// The flight deck: the faceted canopy from inside (the centre pane, the two quarter-lights, the two
// chin windows and the overhead rendezvous window in its light well, each in a framed, bolted
// surround), the console under it with the main panel (the attitude ball in its octagonal bezel, the
// altitude and rate tapes, fuel, the guidance computer's display and its keypad on the shelf, the
// gear lamps, guarded toggles, placards and the clipped checklist), the mission clock on the panel's
// top edge, the flank camera's screen, the gimballed helm seat with its harness, footrest and hand
// controllers, the jump seat, the equipment racks with the cabin air panel and the landing radar
// scope, the ribs and the domed overhead with the optical sight hanging in it, the light strip, the
// suit and helmet on their hook, and the finds (design.md, "The flight deck"; the LM cabin and panel
// of frames 26, 27 and 28, the hand controllers and round-cornered windows of 30, the upright seat
// of 32 and 33).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the flight deck
//   build({ zones })       builds into zones.flight and returns what idle moves
//   controls               the helm seat, take off, home, the sessions, the reply, the radar, the
//                          landing lights, the abort guard, cabin air, the jump seat, the finds
//   idle(t, own, drive)    the readouts from STATE.now, the seat's swing, the lamps
//
// Everything is in the room's coordinates (plan.js). The pilot sits facing +z, so the pilot's right
// is -x. The statics are built in the shared materials of kit.js and joined zone by zone (heron.js);
// what moves, and every face drawn on a canvas, is a mesh of its own. The ladder's head in the aft
// starboard corner is deck.js's; this file leaves its well open in the floor.
import { THREE, basic, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, lamps, bin, quad, block, rod, pipe, plate, mesh, hitBox, shell, skirting, lamp, lightStrip, corners, unit, hash, FACE, MONO, LAMPS, INK, COLOURS } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, GLASS, HALF, CORNER, HELM, JUMP, STATE, WELL, octagon, flightState } from './plan.js';

export const AREAS = PLAN_AREAS.cockpit;
export const DOORWAYS = PLAN_DOORWAYS.cockpit;

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

///////////////
// Measurements
///////////////

const F = DECKS.flight;
const H = HALF.flight;
const TOP = CEILING.flight;                         // the flat of the overhead, round the light well
const RIM = F + 2.4;                                // the walls' top, where the domed overhead springs
const INNER = { half: 1.4, corner: 0.43 };          // the flat of the overhead, an octagon
const WELLTOP = GLASS.overhead.top;                 // the rendezvous window, up its light well
const REVEAL = 0.11;                                // how deep each window's jamb runs out through the hull
const BEZEL = 0.055;                                // the width of a window's bolted surround
const SPLAY = 0.1;                                  // how far the overhead light well's mouth spreads past its pane
const C = LAYOUT.console;
const SHELF = C.shelf;
const DECK_TOP = C.top;
const LIP = { front: C.z[0] - 0.05, z: 1.3, top: 1.36 };  // the shelf's lip over the face under it; the main panel from the shelf's back to the top
const WIDE = (z) => 0.5 + 0.2115 * (z - C.z[0]);    // the console's half width at z: narrow at the seat, wider at the wall, so the chin windows show past it
const PIVOT = LAYOUT.seat.pivot;
const OCT = octagon(H, CORNER);
const CHAMFER = Math.hypot(CORNER, CORNER);

///////////////
// Frames to build in
///////////////

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A flat frame: its middle, the way across it (r), up it (u, squared to r), and out of it toward
// the viewer (n).
function frame(at, right, up) {
  const r = unit(right);
  const k = dot(up, r);
  const u = unit([up[0] - k * r[0], up[1] - k * r[1], up[2] - k * r[2]]);
  return { at, r, u, n: unit(cross(r, u)) };
}
const on = (f, a, b, c = 0) => [0, 1, 2].map((d) => f.at[d] + a * f.r[d] + b * f.u[d] + c * f.n[d]);
const across = (f, a, b) => [0, 1, 2].map((d) => a * f.r[d] + b * f.u[d]);
const slab = (into, f, a, b, c, w, h, d, skip = []) => block(into, on(f, a, b, c), [f.r, f.u, f.n], [w / 2, h / 2, d / 2], skip);
const V3 = (p) => new THREE.Vector3(...p);
function put(object, f, a = 0, b = 0, c = 0) {
  object.position.set(...on(f, a, b, c));
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(f.r), V3(f.u), V3(f.n)));
  return object;
}
const SQUARE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// The main panel, leaning back a little to face the seat; the face of the console under the shelf;
// the guidance computer's keypad, sloped on the shelf; the racks' faces, looking in from the walls.
const DASH = frame([0, F + 0.89, 1.33], [-1, 0, 0], [0, DECK_TOP - SHELF, LIP.top - LIP.z]);
const DASH_W = 1.12;
const DASH_H = Math.hypot(DECK_TOP - SHELF, LIP.top - LIP.z);
const LOWER = frame([0, F + 0.45, C.z[0]], [-1, 0, 0], [0, 1, 0]);
const KEYS = frame([-0.23, F + 0.81, 1.05], [-1, 0, 0], [0, Math.sin(0.2), Math.cos(0.2)]);   // low and near flat, under the seated eye's line to the display's last register
const RP = LAYOUT.racks.port;
const RS = LAYOUT.racks.starboard;
const PORT = frame([RP.x[1], F, (RP.z[0] + RP.z[1]) / 2], [0, 0, -1], [0, 1, 0]);
const STBD = frame([RS.x[0], F, (RS.z[0] + RS.z[1]) / 2], [0, 0, 1], [0, 1, 0]);

// Where the instruments sit on the main panel, [a, b] across and up it from its middle (a toward the
// pilot's right).
const AT = {
  alt: [-0.495, -0.005],
  rate: [-0.425, -0.005],
  clock: [-0.215, 0.087],
  screen: [-0.215, -0.022],
  ball: [0, 0],
  dsky: [0.205, 0],
  fuel: [0.34, -0.005],
  gear: [0.425, 0.05],
  landing: [0.425, -0.035],
  abort: [0.505, -0.035],
};
const TAPE = { w: 0.042, h: 0.16, show: 0.2 };      // a tape's window, and how much of its length shows

// Each glazed opening: which wall of the octagon (plan.js octagon: 1 the +x+z chamfer, 2 the +z wall,
// 3 the -x+z chamfer), where along it from its first corner, and how high.
const G = GLASS;
const PANES = [
  { name: 'canopy', side: 2, u: [OCT[2][0] - G.canopy.x, OCT[2][0] + G.canopy.x], v: G.canopy.y },
  { name: 'quarter-left', side: 1, u: [CHAMFER - G.quarter.along[1], CHAMFER - G.quarter.along[0]], v: G.quarter.y },
  { name: 'quarter-right', side: 3, u: G.quarter.along, v: G.quarter.y },
  { name: 'chin-left', side: 2, u: [OCT[2][0] - G.chin.x[1], OCT[2][0] - G.chin.x[0]], v: G.chin.y },
  { name: 'chin-right', side: 2, u: [OCT[2][0] + G.chin.x[0], OCT[2][0] + G.chin.x[1]], v: G.chin.y },
];
const OVER = frame([0, TOP, (G.overhead.z[0] + G.overhead.z[1]) / 2], [1, 0, 0], [0, 0, 1]);
const OVER_HALF = [G.overhead.x, (G.overhead.z[1] - G.overhead.z[0]) / 2];

// The frame of a pane in its wall, facing in.
function paneFrame(pane) {
  const [a, b] = [OCT[pane.side], OCT[(pane.side + 1) % 8]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t = [(b[0] - a[0]) / long, 0, (b[1] - a[1]) / long];
  const mid = (pane.u[0] + pane.u[1]) / 2;
  return { f: frame([a[0] + t[0] * mid, (pane.v[0] + pane.v[1]) / 2, a[1] + t[2] * mid], t, [0, 1, 0]), w: pane.u[1] - pane.u[0], h: pane.v[1] - pane.v[0] };
}

///////////////
// Drawing helpers
///////////////

// Words fitted inside a width, never past it.
function label(pen, words, x, y, wide, px, { color = INK.caption, align = 'center', weight = 700, family = FACE, base = 'middle', track = 0 } = {}) {
  text(pen, words, x, y, { font: fitFont(pen, words, wide, px, family, weight, track), color, align, base });
}

function rounded(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.lineTo(x + w - r, y);
  pen.quadraticCurveTo(x + w, y, x + w, y + r);
  pen.lineTo(x + w, y + h - r);
  pen.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  pen.lineTo(x + r, y + h);
  pen.quadraticCurveTo(x, y + h, x, y + h - r);
  pen.lineTo(x, y + r);
  pen.quadraticCurveTo(x, y, x + r, y);
  pen.closePath();
}

function screw(pen, x, y, r) {
  pen.fillStyle = '#9AA1A8';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#2A2E33';
  pen.lineWidth = Math.max(1, r * 0.35);
  pen.beginPath();
  pen.moveTo(x - r * 0.6, y);
  pen.lineTo(x + r * 0.6, y);
  pen.stroke();
}

// The dark crackle finish of a panel face, with a seam round it and a screw at each corner.
function crackle(pen, w, h, seed = 1, colour = '#454B53') {
  pen.fillStyle = colour;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(0, 0, 0, 0.16)';
  const dots = Math.round((w * h) / 90);
  for (let i = 0; i < dots; i += 1) pen.fillRect(hash(seed * 977 + i) * w, hash(seed * 131 + i * 7) * h, 1.6, 1.6);
  pen.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i < dots / 2; i += 1) pen.fillRect(hash(seed * 59 + i * 3) * w, hash(seed * 313 + i * 11) * h, 1.4, 1.4);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  pen.lineWidth = Math.max(2, w * 0.003);
  pen.strokeRect(1, 1, w - 2, h - 2);
  pen.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  pen.strokeRect(4, 4, w - 8, h - 8);
  const s = Math.max(3, Math.min(w, h) * 0.02);
  for (const [x, y] of [[s * 2, s * 2], [w - s * 2, s * 2], [s * 2, h - s * 2], [w - s * 2, h - s * 2]]) screw(pen, x, y, s);
}

// A red placard with white words, or a white one with black words.
function placard(pen, words, x, y, w, h, red = true) {
  pen.fillStyle = red ? '#B3352B' : '#E9E6DC';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  pen.lineWidth = 1;
  pen.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  label(pen, words, x + w / 2, y + h / 2 + 1, w * 0.86, h * 0.72, { color: red ? '#FFFFFF' : '#1A1A1A' });
}

// The photographed grain this deck's own materials wear (wear.js) over the colours they have, as the
// shared surfaces of kit.js wear theirs.
const WORN = { ship: 'heron', room: 'room', ahead: 0, grime: 0.18, chips: 0, relief: 0.1, spread: 0.12, dirt: '#2A2621' };
const ENAMEL = { ...WORN, set: 'plastic', setScale: 0.4, setStrength: [1, 2.6, 1.4], mirror: 0.25 };
const FACED = { ...ENAMEL, grime: 0.06, fill: 5 };         // a drawn face takes more of the room's own light, in place of the glow it does not have
const HIDE = { ...WORN, set: 'leather', setScale: 0.4, setStrength: [0.35, 2.4, 1.6], mirror: 0.3 };
const BRUSHED = { ...WORN, set: 'metal', setScale: 0.35, setStrength: [1, 1.6, 1.2], mirror: 0.45 };
const WOVEN = { ...WORN, set: 'canvas', setScale: 0.12, setStrength: [0.5, 1.2, 0.8] };

// What of a drawn face is lit from behind: its legends and its pale lines, and not the enamel they
// stand on. The drawing itself where a canvas cannot be read (under Node).
function legends(map) {
  const { width, height } = map.image;
  const pixels = map.image.getContext?.('2d')?.getImageData?.(0, 0, width, height);
  if (!pixels?.data) return map;
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const lum = (data[i] * 0.3 + data[i + 1] * 0.55 + data[i + 2] * 0.15) / 255;
    const k = clamp((lum - 0.5) / 0.25);
    for (let c = 0; c < 3; c += 1) data[i + c] *= k;
  }
  return canvasTex(width, height, (pen) => pen.putImageData(pixels, 0, 0));
}

// The material of a drawn face: moulded enamel with its line work standing in relief, its legends
// lit from behind by `glow`, or a printed card or a painted door with no light of its own at 0.
function drawn(map, glow, how = FACED) {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.12 });
  if (glow > 0) Object.assign(material, { emissive: new THREE.Color(0xffffff), emissiveMap: legends(map), emissiveIntensity: glow });
  const normalMap = relief(map.image, { strength: 0.7 });
  if (normalMap) Object.assign(material, { normalMap, normalScale: new THREE.Vector2(0.6, 0.6) });
  return wear(material, how);
}

// Panels moulded with round edges for a face `w` by `h` drawn as one: `cells` gives each panel's
// middle and size on the face, and their fronts lie in its plane.
function moulded(w, h, cells, deep = 0.024, r = 0.007) {
  const into = { position: [], normal: [], uv: [] };
  for (const [a, b, cw, ch] of cells) {
    const box = roundedBox(cw, ch, deep, r, 2);
    const p = box.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y] = [p[i] + a, p[i + 1] + b];
      into.position.push(x, y, p[i + 2] - deep / 2);
      into.uv.push(x / w + 0.5, y / h + 0.5);
    }
    for (const n of box.attributes.normal.array) into.normal.push(n);
    box.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2]]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(into[key], size));
  return geometry;
}

// A face of the inside drawn on a canvas and lit by the room, its legends glowing a little: the
// panel's own backlight, so they can be read in the red of a burn. Flat where it lies in a bezel;
// given `cells`, moulded panels standing out of the wall.
function face(parent, f, a, b, w, h, draw, { ppm = 900, glow = 0.42, name = '', lift = 0.002, cells = null, how = FACED } = {}) {
  const map = canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), draw);
  const made = put(new THREE.Mesh(cells ? moulded(w, h, cells) : new THREE.PlaneGeometry(w, h), drawn(map, glow, how)), f, a, b, lift);
  made.name = name;
  parent.add(made);
  return made;
}

// A face that is drawn again as it runs: the clock, the guidance computer's display. Unlit, its own
// light; drawn again only when what it shows has changed.
function liveFace(parent, f, a, b, w, h, px, draw, name) {
  const [cw, ch] = [Math.round(w * px), Math.round(h * px)];
  const map = canvasTex(cw, ch, () => {});
  const made = put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false })), f, a, b, 0.003);
  made.name = name;
  parent.add(made);
  const live = { mesh: made, map, w: cw, h: ch, shown: undefined, draw };
  redraw(live, null);
  return live;
}
function redraw(live, value) {
  const key = JSON.stringify(value);
  if (key === live.shown) return;
  live.shown = key;
  const pen = live.map.image?.getContext?.('2d');
  if (!pen) return;
  live.draw(pen, live.w, live.h, value);
  live.map.needsUpdate = true;
}

// What `laid` puts into a heap keeps the normals it was given when the heap is eased (kit.js mesh).
function kept(into, laid) {
  const from = into.position.length;
  laid();
  into.parts?.push({ from, to: into.position.length, eased: () => false });
}

// Any geometry of three.js, laid into a heap at a point, the light rolling round its shallow bends.
function lay(into, geometry, at = [0, 0, 0]) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.translate(...at);
  const n = smoothed(new THREE.BufferGeometry().setAttribute('position', g.attributes.position), 0.9).attributes.normal.array;
  const [p, uv] = [g.attributes.position.array, g.attributes.uv.array];
  kept(into, () => {
    for (let i = 0; i < p.length; i += 1) {
      into.position.push(p[i]);
      into.normal.push(n[i]);
    }
    for (let i = 0; i < uv.length; i += 1) into.uv.push(uv[i]);
  });
  if (g !== geometry) g.dispose();
  geometry.dispose();
}

// A turned part, a knob, a collar or a cap: radius r0 at its top and r1 at its foot, both ends eased.
function turned(r0, r1, high) {
  const e = Math.min(0.004, Math.min(r0, r1, high) * 0.22);
  const points = [[0, -high / 2], [r1 - e, -high / 2], [r1, -high / 2 + e], [r0, high / 2 - e], [r0 - e, high / 2], [0, high / 2]];
  const r = Math.max(r0, r1);
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), r < 0.012 ? 12 : r < 0.035 ? 18 : 28);
}

// A small hex-headed bolt standing out of a face.
function bolt(into, f, a, b, c = 0, r = 0.0065) {
  slab(into, f, a, b, c + 0.004, r * 2, r * 2, 0.008, ['-w']);
}

///////////////
// Padding, webbing and moulded parts
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// A heap whose corners carry a colour each, for a part drawn in one material of its own: the seats'
// cushions, their webbing, their metal.
function heap() {
  return { position: [], normal: [], uv: [], color: [] };
}
// Every corner put in `into` since its colours last caught up takes `hex`.
function tint(into, hex) {
  const c = new THREE.Color(hex);
  while (into.color.length < into.position.length) into.color.push(c.r, c.g, c.b);
}
function painted(parent, into, material, name) {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(into[key], size));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// A cushion or a moulded block: a box about `c` on its three axes with every edge and corner rounded
// by `e`, so light rolls round it as round a padded or cast thing. Its texture is laid a metre to a
// metre across each face.
function pad(into, c, axes, half, e) {
  const [u, v, w] = axes.map(unit);
  const box = roundedBox(2 * half[0], 2 * half[1], 2 * half[2], Math.min(e, 0.98 * Math.min(...half)), e >= 0.02 ? 3 : e >= 0.006 ? 2 : 1);
  const [p, n] = [box.attributes.position.array, box.attributes.normal.array];
  const turn = (a, i) => [0, 1, 2].map((d) => a[i] * u[d] + a[i + 1] * v[d] + a[i + 2] * w[d]);
  const order = dot(cross(u, v), w) > 0 ? [0, 3, 6] : [0, 6, 3];
  kept(into, () => {
    for (let t = 0; t < p.length; t += 9) {
      const [i, j] = [[1, 2], [0, 2], [0, 1]][Math.floor((3 * t) / p.length)];   // the box's faces come an axis at a time
      for (const k of order) {
        into.position.push(...add(turn(p, t + k), c));
        into.normal.push(...turn(n, t + k));
        into.uv.push(p[t + k + i], p[t + k + j]);
      }
    }
  });
  box.dispose();
}

// A bar of flat section swept along a run of points in one piece, its bends eased over `back` metres
// and its edges rounded by `e`; its face turns toward each length's `normals` entry.
function sweep(into, points, normals, width, thick, e, back) {
  const mix = (a, b, t) => [0, 1, 2].map((d) => a[d] + (b[d] - a[d]) * t);
  const path = [{ p: points[0], n: normals[0] }];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [a, q, b] = [points[i - 1], points[i], points[i + 1]];
    const from = mix(q, a, Math.min(0.45, back / Math.hypot(...sub(q, a))));
    const to = mix(q, b, Math.min(0.45, back / Math.hypot(...sub(b, q))));
    for (const t of [0, 0.25, 0.5, 0.75, 1]) path.push({ p: mix(mix(from, q, t), mix(q, to, t), t), n: mix(normals[i - 1], normals[i], t) });
  }
  path.push({ p: points[points.length - 1], n: normals[normals.length - 1] });
  // The section: a flat bar's outline, its corners turned in two steps.
  const outline = [];
  for (const [i, [sx, sy]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
    for (let k = 0; k <= 2; k += 1) {
      const t = ((i + k / 2) * PI) / 2;
      const [x, y] = [Math.cos(t), Math.sin(t)];
      outline.push([sx * (width / 2 - e) + x * e, sy * (thick / 2 - e) + y * e, x, y]);
    }
  }
  let run = 0;
  const rings = path.map(({ p, n }, i) => {
    const way = unit(sub(path[Math.min(i + 1, path.length - 1)].p, path[Math.max(i - 1, 0)].p));
    const side = unit(cross(n, way));
    const up = cross(way, side);
    if (i) run += Math.hypot(...sub(p, path[i - 1].p));
    const spot = (x, y) => [0, 1, 2].map((d) => x * side[d] + y * up[d]);
    return outline.map(([x, y, nx, ny]) => ({ p: add(p, spot(x, y)), n: spot(nx, ny), uv: [run / 0.18, x / width + 0.5], way }));
  });
  kept(into, () => {
    const put3 = (three, facing) => {
      const out = facing ?? add(add(three[0].n, three[1].n), three[2].n);
      const faced = dot(cross(sub(three[1].p, three[0].p), sub(three[2].p, three[0].p)), out) >= 0;
      for (const k of faced ? [0, 1, 2] : [0, 2, 1]) {
        into.position.push(...three[k].p);
        into.normal.push(...(facing ?? three[k].n));
        into.uv.push(...three[k].uv);
      }
    };
    for (let i = 1; i < rings.length; i += 1) {
      for (let k = 0; k < outline.length; k += 1) {
        const [a, b, c, d] = [rings[i - 1][k], rings[i][k], rings[i][(k + 1) % outline.length], rings[i - 1][(k + 1) % outline.length]];
        put3([a, b, c]);
        put3([a, c, d]);
      }
    }
    for (const [ring, way] of [[rings[0], rings[0][0].way.map((x) => -x)], [rings[rings.length - 1], rings[rings.length - 1][0].way]]) {
      for (let k = 1; k < ring.length - 1; k += 1) put3([ring[0], ring[k], ring[k + 1]], way);
    }
  });
}

// A strap of webbing along a run of points, lying on whatever it is laid over.
const strap = (into, points, normals, width = 0.045, thick = 0.005) => sweep(into, points, normals, width, thick, thick * 0.45, 0.025);

// A round tube along a run of points, laid into a heap that carries its own colours: eased by kit.js
// in one of the shared surfaces, and taken from there.
function tube(into, points, radius) {
  const run = bin();
  pipe(run, points, radius, 12);
  const { geometry } = mesh(new THREE.Group(), run, surfaces().rail);
  for (const key of ['position', 'normal', 'uv']) for (const x of geometry.attributes[key].array) into[key].push(x);
  geometry.dispose();
}

// Any geometry of three.js, moved by `matrix` and laid into a heap.
function cast(into, geometry, matrix) {
  geometry.applyMatrix4(matrix);
  lay(into, geometry);
}
const place = (at, rx = 0, ry = 0, rz = 0, scale = [1, 1, 1]) => new THREE.Matrix4().compose(V3(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(scale));

// A rubber boot round a stalk: a bellows of `folds` rings from radius r0 at its foot to r1 at its top.
function boot(r0, r1, high, folds = 4) {
  const points = [new THREE.Vector2(0.001, 0)];
  for (let i = 0; i <= folds * 2; i += 1) {
    const q = i / (folds * 2);
    const r = r0 + (r1 - r0) * q;
    points.push(new THREE.Vector2(i % 2 ? r * 0.82 : r, high * q));
  }
  points.push(new THREE.Vector2(0.001, high));
  return new THREE.LatheGeometry(points, 24);
}

///////////////
// The art on the faces
///////////////

// The main panel, 1.12 by 0.23 m (frame 27): grey crackle, the instruments' bezels and windows, their
// legends, the placards. The moving parts stand in front of it.
function drawDash(pen, w, h) {
  const k = w / DASH_W;
  const X = (a) => (a + DASH_W / 2) * k;
  const Y = (b) => (DASH_H / 2 - b) * k;
  crackle(pen, w, h, 3);
  // Seams between the panel's sections.
  pen.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  pen.lineWidth = 2;
  for (const a of [-0.35, -0.1, 0.1, 0.305]) {
    pen.beginPath();
    pen.moveTo(X(a), 6);
    pen.lineTo(X(a), h - 6);
    pen.stroke();
  }
  const window = (a, b, ww, hh, words, unit) => {
    const [x, y] = [X(a - ww / 2), Y(b + hh / 2)];
    pen.fillStyle = '#111418';
    rounded(pen, x - 5, y - 5, ww * k + 10, hh * k + 10, 6);
    pen.fill();
    pen.strokeStyle = '#8D959D';
    pen.lineWidth = 2;
    pen.stroke();
    label(pen, words, X(a), Y(b + hh / 2) - 14, ww * k + 18, 15);
    if (unit) label(pen, unit, X(a), Y(b - hh / 2) + 13, ww * k + 18, 12, { color: INK.dim });
  };
  window(AT.alt[0], AT.alt[1], TAPE.w, TAPE.h, 'ALT', 'M');
  window(AT.rate[0], AT.rate[1], TAPE.w, TAPE.h, 'RATE', 'M/S');
  // A pointer at each tape's middle, where its reading is.
  pen.fillStyle = INK.amber;
  for (const t of [AT.alt, AT.rate]) {
    pen.beginPath();
    pen.moveTo(X(t[0] - TAPE.w / 2) - 9, Y(t[1]) - 6);
    pen.lineTo(X(t[0] - TAPE.w / 2) - 1, Y(t[1]));
    pen.lineTo(X(t[0] - TAPE.w / 2) - 9, Y(t[1]) + 6);
    pen.fill();
  }
  // The clock's bezel and the screen's.
  const box = (a, b, ww, hh) => {
    pen.fillStyle = '#0D1013';
    rounded(pen, X(a - ww / 2) - 6, Y(b + hh / 2) - 6, ww * k + 12, hh * k + 12, 7);
    pen.fill();
    pen.strokeStyle = '#9AA2AA';
    pen.lineWidth = 3;
    pen.stroke();
  };
  box(AT.clock[0], AT.clock[1], 0.2, 0.026);
  box(AT.screen[0], AT.screen[1], 0.214, 0.122);
  label(pen, 'FLANK CAMERA', X(AT.screen[0]), Y(AT.screen[1] - 0.061) + 12, 0.2 * k, 11, { color: INK.dim });
  // The attitude ball's octagonal bezel, its roll scale round it.
  const [bx, by] = [X(AT.ball[0]), Y(AT.ball[1])];
  const oct = (r) => {
    pen.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const t = (i / 8) * TAU + PI / 8;
      pen.lineTo(bx + Math.cos(t) * r, by + Math.sin(t) * r);
    }
    pen.closePath();
  };
  pen.fillStyle = '#23272C';
  oct(0.104 * k);
  pen.fill();
  pen.fillStyle = '#0A0C0E';
  oct(0.082 * k);
  pen.fill();
  pen.strokeStyle = '#E8ECEF';
  for (let d = -60; d <= 60; d += 10) {
    const t = ((d - 90) / 180) * PI;
    const [r0, r1] = [0.084 * k, (d % 30 ? 0.09 : 0.095) * k];
    pen.lineWidth = d % 30 ? 1.5 : 3;
    pen.beginPath();
    pen.moveTo(bx + Math.cos(t) * r0, by + Math.sin(t) * r0);
    pen.lineTo(bx + Math.cos(t) * r1, by + Math.sin(t) * r1);
    pen.stroke();
  }
  // The guidance computer's display, its bezel.
  box(AT.dsky[0], AT.dsky[1], 0.17, 0.196);
  // Fuel, its scale.
  window(AT.fuel[0], AT.fuel[1], 0.032, TAPE.h, 'FUEL', '%');
  pen.strokeStyle = '#E8ECEF';
  for (let q = 0; q <= 10; q += 1) {
    const y = Y(AT.fuel[1] - TAPE.h / 2 + (TAPE.h * q) / 10);
    pen.lineWidth = q % 5 ? 1 : 2.5;
    pen.beginPath();
    pen.moveTo(X(AT.fuel[0] + 0.016) + 5, y);
    pen.lineTo(X(AT.fuel[0] + 0.016) + (q % 5 ? 11 : 16), y);
    pen.stroke();
    if (q % 5 === 0) label(pen, String(q * 10), X(AT.fuel[0] + 0.016) + 31, y, 24, 12);
  }
  // The gear lamps: one for each fin.
  label(pen, 'GEAR', X(AT.gear[0] + 0.045), Y(AT.gear[1] + 0.034), 0.12 * k, 14);
  ['A', 'B', 'C'].forEach((fin, i) => {
    const a = AT.gear[0] + i * 0.045;
    pen.fillStyle = '#0D1013';
    pen.fillRect(X(a - 0.019), Y(AT.gear[1] + 0.015), 0.038 * k, 0.03 * k);
    label(pen, fin, X(a), Y(AT.gear[1] - 0.024), 0.03 * k, 12, { color: INK.dim });
  });
  // The landing lights' lamp and the abort lamp.
  for (const [at, words] of [[AT.landing, 'LDG LT'], [AT.abort, 'ABORT']]) {
    pen.fillStyle = '#0D1013';
    pen.fillRect(X(at[0] - 0.03), Y(at[1] + 0.017), 0.06 * k, 0.034 * k);
    label(pen, words, X(at[0]), Y(at[1] - 0.03), 0.07 * k, 12);
  }
  placard(pen, 'NO STAGE ON PAD', X(0.395), Y(-0.087), 0.15 * k, 0.02 * k);
}

// The face of the console under the shelf, 1.0 by 0.66 m: the guarded toggles and their legends, the
// switch row, the circuit breakers and their placards.
const ROW1 = ['MAIN ARM', 'RCS A', 'RCS B', 'LDG RDR', 'PROP VENT', 'ASC FEED', 'DES VENT', 'STAGE'];
const ROW2 = ['LDG LT', 'CABIN FAN', 'GLYCOL', 'SUIT LOOP', 'HTR', 'S-BAND', 'VHF', 'TAPE', 'CAMERA'];
const LOWER_W = 1.0;
const LOWER_H = 0.66;
const TOGGLE1 = ROW1.map((words, i) => ({ words, x: -0.42 + i * 0.12, y: F + 0.67 }));
const TOGGLE2 = ROW2.map((words, i) => ({ words, x: -0.42 + i * 0.08, y: F + 0.55 }));
const BREAKERS = { rows: [F + 0.31, F + 0.26, F + 0.21, F + 0.16], x: (i) => 0.12 - i * 0.05, count: 11 };
const CARD = { x: [0.27, 0.45], y: [F + 0.38, F + 0.59] };
function drawLower(pen, w, h) {
  const k = w / LOWER_W;
  const X = (x) => (LOWER_W / 2 - x) * k;
  const Y = (y) => (F + 0.45 + LOWER_H / 2 - y) * k;
  crackle(pen, w, h, 5);
  // Section frames.
  pen.strokeStyle = 'rgba(232, 236, 239, 0.55)';
  pen.lineWidth = 2;
  rounded(pen, X(0.48), Y(F + 0.75), 0.96 * k, 0.15 * k, 6);
  pen.stroke();
  rounded(pen, X(0.25), Y(F + 0.615), 0.73 * k, 0.12 * k, 6);
  pen.stroke();
  for (const { words, x, y } of TOGGLE1) {
    label(pen, words, X(x), Y(y - 0.045), 0.11 * k, 13);
    label(pen, 'ON', X(x), Y(y + 0.04), 0.05 * k, 10, { color: INK.dim });
  }
  for (const { words, x, y } of TOGGLE2) label(pen, words, X(x), Y(y - 0.04), 0.075 * k, 11);
  // The breakers' field and its rows' legends.
  pen.strokeStyle = 'rgba(232, 236, 239, 0.45)';
  rounded(pen, X(0.24), Y(F + 0.35), 0.72 * k, 0.22 * k, 6);
  pen.stroke();
  ['EPS', 'ECS', 'GN&C', 'COMM'].forEach((words, r) => label(pen, words, X(0.19), Y(BREAKERS.rows[r]), 0.07 * k, 12));
  placard(pen, 'CB IN = ON', X(0.46), Y(F + 0.2), 0.16 * k, 0.022 * k);
  placard(pen, 'HN-7', X(0.46), Y(F + 0.3), 0.08 * k, 0.022 * k, false);
}

// The guidance computer's keypad, 0.22 by 0.18 m: the keys drawn with their legends; the raised rim
// of each key is modelled over them.
const KEYROWS = [['VERB', '+', '7', '8', '9', 'CLR', 'ENTR'], ['NOUN', '-', '4', '5', '6', 'PRO', 'RSET'], ['KEY REL', '0', '1', '2', '3', 'OPR ERR', 'LAMP']];
const KEY = { pitch: 0.029, rows: [0.03, -0.009, -0.048], size: 0.024 };
function drawKeys(pen, w, h) {
  const k = w / 0.22;
  crackle(pen, w, h, 9, '#3A3F46');
  label(pen, 'GUIDANCE COMPUTER', w / 2, 0.016 * k, w * 0.9, 16);
  KEYROWS.forEach((row, r) => row.forEach((words, i) => {
    const [cx, cy] = [(0.11 + (i - 3) * KEY.pitch) * k, (0.09 - KEY.rows[r]) * k];
    const s = KEY.size * k;
    pen.fillStyle = '#C9CDD1';
    pen.fillRect(cx - s / 2, cy - s / 2, s, s);
    pen.fillStyle = '#E6E9EC';
    pen.fillRect(cx - s / 2, cy - s / 2, s, s * 0.18);
    label(pen, words, cx, cy + 1, s * 0.86, words.length > 2 ? 9 : 17, { color: '#16191C' });
  }));
}

// The cabin air panel on the port rack, 1.0 by 0.5 m, drawn a metre to its width.
const AIR = { valve: [0.75, 0.2], flow: [0.92, 0.205] };
function drawAir(pen, w) {
  const k = w;
  crackle(pen, w, w / 2, 11);
  label(pen, 'CABIN AIR', 0.5 * k, 0.04 * k, 0.4 * k, 30);
  const dial = (x, y, r, words, needle) => {
    pen.fillStyle = '#E9E6DC';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#1A1A1A';
    pen.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      const t = PI * 0.75 + (i / 8) * PI * 1.5;
      pen.beginPath();
      pen.moveTo(x + Math.cos(t) * r * 0.78, y + Math.sin(t) * r * 0.78);
      pen.lineTo(x + Math.cos(t) * r * 0.92, y + Math.sin(t) * r * 0.92);
      pen.stroke();
    }
    pen.strokeStyle = '#B3352B';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x, y);
    const t = PI * 0.75 + needle * PI * 1.5;
    pen.lineTo(x + Math.cos(t) * r * 0.8, y + Math.sin(t) * r * 0.8);
    pen.stroke();
    label(pen, words, x, y + r + 16, r * 2.4, 15);
  };
  dial(0.12 * k, 0.2 * k, 0.06 * k, 'CABIN PRESS', 0.62);
  dial(0.3 * k, 0.2 * k, 0.06 * k, 'O2 FLOW', 0.35);
  dial(0.48 * k, 0.2 * k, 0.06 * k, 'CABIN TEMP', 0.5);
  pen.strokeStyle = 'rgba(232, 236, 239, 0.4)';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(AIR.valve[0] * k, AIR.valve[1] * k, 0.085 * k, 0, TAU);
  pen.stroke();
  label(pen, 'REPRESS', 0.75 * k, 0.33 * k, 0.2 * k, 18);
  placard(pen, 'TURN SLOWLY', 0.66 * k, 0.4 * k, 0.18 * k, 0.03 * k);
  label(pen, 'FLOW', AIR.flow[0] * k, 0.12 * k, 0.12 * k, 16);
  pen.fillStyle = '#0D1013';
  pen.fillRect((AIR.flow[0] - 0.035) * k, (AIR.flow[1] - 0.055) * k, 0.07 * k, 0.11 * k);
  for (const [i, words] of ['SUIT FAN 1', 'SUIT FAN 2', 'CO2 SENSOR'].entries()) {
    label(pen, words, (0.12 + i * 0.18) * k, 0.4 * k, 0.16 * k, 14);
  }
}

// Lockers, their doors, latches and labels.
function drawLockers(pen, w, h, words) {
  crackle(pen, w, h, 13, '#7E858D');
  const n = words.length;
  words.forEach((name, i) => {
    const [x, y, ww, hh] = [8 + (i * (w - 16)) / n, 10, (w - 16) / n - 8, h - 20];
    pen.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    pen.lineWidth = 3;
    rounded(pen, x, y, ww, hh, 8);
    pen.stroke();
    pen.fillStyle = '#2A2E33';
    pen.fillRect(x + ww / 2 - 14, y + hh * 0.46, 28, 8);
    placard(pen, name, x + ww * 0.15, y + hh * 0.3, ww * 0.7, Math.min(26, hh * 0.08), false);
  });
}

// The comms panel on the starboard rack, 1.3 by 0.6 m, drawn to its width.
const COMMS = { w: 1.3, h: 0.6, at: [-0.1, 1.17], knobs: ['S-BAND', 'VHF A', 'VHF B', 'ICS', 'MASTER', 'VOX', 'SQUELCH'], knob: (i) => [0.09 + i * 0.17, 0.2] };
function drawComms(pen, w) {
  const k = w / COMMS.w;
  crackle(pen, w, COMMS.h * k, 17);
  label(pen, 'COMMS', 0.1 * k, 0.035 * k, 0.16 * k, 24);
  COMMS.knobs.forEach((words, i) => {
    const [x, y] = COMMS.knob(i).map((v) => v * k);
    pen.fillStyle = '#0D1013';
    pen.beginPath();
    pen.arc(x, y, 0.035 * k, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#E8ECEF';
    pen.lineWidth = 2;
    for (let j = 0; j < 7; j += 1) {
      const t = PI * 0.8 + (j / 6) * PI * 1.4;
      pen.beginPath();
      pen.moveTo(x + Math.cos(t) * 0.042 * k, y + Math.sin(t) * 0.042 * k);
      pen.lineTo(x + Math.cos(t) * 0.05 * k, y + Math.sin(t) * 0.05 * k);
      pen.stroke();
    }
    label(pen, words, x, y + 0.075 * k, 0.15 * k, 16);
  });
  pen.strokeStyle = 'rgba(232, 236, 239, 0.5)';
  rounded(pen, 0.03 * k, 0.33 * k, 1.24 * k, 0.24 * k, 8);
  pen.stroke();
  label(pen, 'AUDIO', 0.1 * k, 0.36 * k, 0.12 * k, 16);
  for (let i = 0; i < 12; i += 1) {
    label(pen, ['T/R', 'REC', 'OFF'][i % 3], (0.089 + i * 0.1) * k, 0.52 * k, 0.08 * k, 12, { color: INK.dim });
  }
  label(pen, 'LANDING RADAR', 1.11 * k, 0.04 * k, 0.19 * k, 18);
}

// The radar scope's face: range rings and a grid, the returns of the ground under the ship.
function drawScope(pen, w, h) {
  pen.fillStyle = '#04100A';
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w / 2, h / 2, w * 0.46];
  pen.strokeStyle = 'rgba(109, 255, 168, 0.55)';
  pen.lineWidth = 2;
  for (const q of [0.33, 0.66, 1]) {
    pen.beginPath();
    pen.arc(cx, cy, r * q, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 12; i += 1) {
    const t = (i / 12) * TAU;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(109, 255, 168, 0.8)';
  for (let i = 0; i < 40; i += 1) {
    const t = hash(i * 3.1) * TAU;
    const q = 0.15 + hash(i * 7.7) * 0.8;
    pen.fillRect(cx + Math.cos(t) * r * q, cy + Math.sin(t) * r * q, 4, 3);
  }
  label(pen, 'ALT 0000', cx, h - 16, w * 0.5, 16, { color: INK.green, family: MONO });
}

// The mission patch: the ship's own emblem, a standing heron in a ring.
function drawPatch(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2 - 2];
  pen.fillStyle = '#7E858D';                        // the locker door it is stuck to, round the patch
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B58CFF';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.fillStyle = '#1B2140';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.8, 0, TAU);
  pen.fill();
  // The heron: a plain silhouette of a standing wading bird, and a sun behind it.
  pen.fillStyle = '#F2B84B';
  pen.beginPath();
  pen.arc(cx + r * 0.36, cy - r * 0.36, r * 0.12, 0, TAU);
  pen.fill();
  pen.fillStyle = '#F1F1EE';
  pen.beginPath();
  pen.ellipse(cx + r * 0.02, cy + r * 0.05, r * 0.26, r * 0.13, -0.5, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#F1F1EE';
  pen.lineWidth = r * 0.06;
  pen.beginPath();
  pen.moveTo(cx - r * 0.16, cy - r * 0.05);
  pen.quadraticCurveTo(cx - r * 0.32, cy - r * 0.3, cx - r * 0.12, cy - r * 0.45);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(cx - r * 0.12, cy - r * 0.45);
  pen.lineTo(cx - r * 0.4, cy - r * 0.42);
  pen.stroke();
  pen.lineWidth = r * 0.035;
  for (const dx of [0.04, 0.12]) {
    pen.beginPath();
    pen.moveTo(cx + r * dx, cy + r * 0.15);
    pen.lineTo(cx + r * dx, cy + r * 0.55);
    pen.stroke();
  }
  label(pen, 'HERON', cx, cy + r * 0.68, r * 0.9, r * 0.17, { color: '#F1F1EE' });
}

// A card with ruled lines and steps, its title at the top.
function drawCard(title, lines, seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#EDEAE0';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#B3352B';
    pen.fillRect(0, 0, w, h * 0.09);
    label(pen, title, w / 2, h * 0.047, w * 0.9, h * 0.06, { color: '#FFFFFF' });
    pen.strokeStyle = 'rgba(30, 40, 60, 0.35)';
    pen.lineWidth = 1;
    const rows = 14;
    for (let i = 0; i < rows; i += 1) {
      const y = h * (0.14 + (i * 0.84) / rows);
      pen.beginPath();
      pen.moveTo(w * 0.05, y);
      pen.lineTo(w * 0.95, y);
      pen.stroke();
      label(pen, lines[i % lines.length], w * 0.07, y + h * 0.03, w * 0.86 * (0.6 + 0.4 * hash(seed + i)), h * 0.038, { color: '#1C2230', align: 'left', weight: 600 });
    }
  };
}
// The seats' cover: diamond quilting, each diamond puffed up between its stitched seams, white so the
// colour on the cushion's corners shows through it (charcoal cushions, the red head pad of 32 and 33).
function drawQuilt(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  const s = w / 2;
  for (let i = -1; i <= 2; i += 1) {
    for (let j = -1; j <= 4; j += 1) {
      const [cx, cy] = [i * s + (j % 2 ? s / 2 : 0), (j * s) / 2];
      const glow = pen.createRadialGradient(cx, cy, 0, cx, cy, s * 0.62);
      glow.addColorStop(0, '#FFFFFF');
      glow.addColorStop(1, '#AEB0B2');
      pen.fillStyle = glow;
      pen.beginPath();
      pen.moveTo(cx, cy - s / 2);
      pen.lineTo(cx + s / 2, cy);
      pen.lineTo(cx, cy + s / 2);
      pen.lineTo(cx - s / 2, cy);
      pen.closePath();
      pen.fill();
      pen.lineWidth = 3;
      pen.strokeStyle = '#5E6164';
      pen.stroke();
    }
  }
}

// Webbing: a fine weave across the strap and a row of stitches down each edge.
function drawWebbing(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let x = 0; x < w; x += 3) pen.fillRect(x, 0, 1, h);
  pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
  for (let x = 2; x < w; x += 8) for (const y of [h * 0.14, h * 0.82]) pen.fillRect(x, y, 4, 2);
}

// The stowage lids over the chin windows' sills and their fronts, read from the helm seat, on one
// canvas 1024 by 576: the port lid (the pilot's left) and the starboard lid side by side in its top
// 384, their fronts under them.
const STOW = {
  w: 1024,
  h: 576,
  lid: (s) => [s > 0 ? 0 : 512, 0, 512, 384],
  front: (s) => [s > 0 ? 0 : 512, 384, 512, 160],
  words: {
    1: { title: 'SURVIVAL KIT', line: '2 CREW  -  72 H', front: 'KIT A', tag: 'PULL TO OPEN' },
    '-1': { title: 'CHARTS  -  FILM', line: 'STOW FOR LANDING', front: 'KIT B', tag: 'O2 MASKS 2X' },
  },
};
function drawStowage(pen, w, h) {
  for (const s of [1, -1]) {
    const words = STOW.words[s];
    const [lx, ly, lw, lh] = STOW.lid(s);
    pen.save();
    pen.translate(lx, ly);
    crackle(pen, lw, lh, s > 0 ? 23 : 29, '#7E858D');
    // The hinge along the back edge, the recessed pull at the front, the title and its line.
    pen.fillStyle = '#5A6068';
    pen.fillRect(10, 8, lw - 20, 14);
    pen.fillStyle = '#2A2E33';
    rounded(pen, lw / 2 - 70, lh - 92, 140, 34, 14);
    pen.fill();
    pen.fillStyle = '#9AA1A8';
    pen.fillRect(lw / 2 - 52, lh - 80, 104, 8);
    placard(pen, words.title, 60, 64, lw - 120, 58, false);
    label(pen, words.line, lw / 2, 160, lw - 140, 34, { color: '#1C2026' });
    placard(pen, 'NO STEP', lw / 2 - 80, 204, 160, 34, true);
    // Hazard chevrons along the front edge, where the shins pass.
    pen.save();
    pen.beginPath();
    pen.rect(10, lh - 40, lw - 20, 28);
    pen.clip();
    for (let x = -30; x < lw; x += 36) {
      pen.fillStyle = '#E8B020';
      pen.beginPath();
      pen.moveTo(x, lh - 12);
      pen.lineTo(x + 18, lh - 40);
      pen.lineTo(x + 36, lh - 40);
      pen.lineTo(x + 18, lh - 12);
      pen.fill();
      pen.fillStyle = '#1C1C1C';
      pen.beginPath();
      pen.moveTo(x + 18, lh - 12);
      pen.lineTo(x + 36, lh - 40);
      pen.lineTo(x + 54, lh - 40);
      pen.lineTo(x + 36, lh - 12);
      pen.fill();
    }
    pen.restore();
    pen.restore();
    const [fx, fy, fw, fh] = STOW.front(s);
    pen.save();
    pen.translate(fx, fy);
    crackle(pen, fw, fh, s > 0 ? 31 : 37, '#6E757D');
    // The two latches' plates, drawn where the modelled latches stand, and the legends between them.
    for (const u of [0.2, 0.8]) {
      pen.fillStyle = '#3A3F46';
      rounded(pen, fw * u - 34, 28, 68, 64, 8);
      pen.fill();
    }
    placard(pen, words.front, fw / 2 - 70, 30, 140, 44, false);
    label(pen, words.tag, fw / 2, 104, fw * 0.4, 26, { color: '#E8ECEF' });
    pen.restore();
  }
}

const CHECKLIST = ['P63 BRAKING', 'ENG ARM - DES', 'LDG RDR - ON', 'GEAR - 3 GREEN', 'THROTTLE - AUTO', 'P64 APPROACH', 'RATE OF DESC', 'P66 MANUAL', 'CONTACT - STOP', 'ENG STOP', 'P68 LANDED', 'STRIP LT - WHITE'];
const PLAN_CARD = ['T-0 IGNITION', 'P12 ASCENT', 'PITCH OVER 90', 'CRUISE BURN', 'FLIP 180', 'P63 BRAKING', 'COAST TO ORBIT', 'RADIATORS OPEN', 'P30 ORBIT', 'HOME: P64'];

// The altitude tape (log), the rate tape and the attitude ball's skin.
const TAPE_PX = [96, 1600];
const altAt = (alt) => 0.1 + 0.8 * clamp(Math.log10(1 + Math.max(0, alt)) / 5.4);
const rateAt = (rate) => 0.5 + 0.4 * clamp(Math.asinh(rate / 4) / Math.asinh(100), -1, 1);
function drawTape(marks, at) {
  return (pen, w, h) => {
    pen.fillStyle = '#E9E6DC';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#16191C';
    for (const [value, words] of marks) {
      const y = (1 - at(value)) * h;
      pen.lineWidth = words ? 4 : 2;
      pen.beginPath();
      pen.moveTo(0, y);
      pen.lineTo(words ? w * 0.32 : w * 0.18, y);
      pen.stroke();
      if (words) label(pen, words, w * 0.66, y, w * 0.6, 30, { color: '#16191C' });
    }
  };
}
const ALT_MARKS = [[0, '0'], [3, ''], [10, '10'], [30, '30'], [100, '100'], [300, '300'], [1000, '1K'], [3000, '3K'], [10000, '10K'], [30000, '30K'], [100000, '100K'], [200000, '200K']];
const RATE_MARKS = [[-400, '-400'], [-100, '-100'], [-25, '-25'], [-5, '-5'], [-1, ''], [0, '0'], [1, ''], [5, '+5'], [25, '+25'], [100, '+100'], [400, '+400']];
function drawBall(pen, w, h) {
  // An equirectangular skin: white sky over the grey ground, a line every 10 degrees and the pitch
  // figures every 30, centred where the ball faces the pilot (u 0.25).
  pen.fillStyle = '#ECEDEA';
  pen.fillRect(0, 0, w, h / 2);
  pen.fillStyle = '#3B3F45';
  pen.fillRect(0, h / 2, w, h / 2);
  pen.strokeStyle = '#B3352B';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(0, h / 2);
  pen.lineTo(w, h / 2);
  pen.stroke();
  for (let d = -80; d <= 80; d += 10) {
    if (!d) continue;
    const y = h / 2 - (d / 180) * h;
    pen.strokeStyle = d > 0 ? '#3B3F45' : '#E8ECEF';
    pen.lineWidth = d % 30 ? 1 : 2;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
    if (d % 30 === 0) for (const u of [0.25, 0.75]) label(pen, String(Math.abs(d)), u * w, y + (d > 0 ? 9 : -9), 30, 14, { color: d > 0 ? '#3B3F45' : '#E8ECEF' });
  }
  pen.strokeStyle = 'rgba(60, 64, 70, 0.6)';
  pen.lineWidth = 1;
  for (let i = 0; i < 12; i += 1) {
    pen.beginPath();
    pen.moveTo((i / 12) * w, 0);
    pen.lineTo((i / 12) * w, h);
    pen.stroke();
  }
}

///////////////
// The instruments, as flight state reads on them
///////////////

// What each instrument shows at a moment of flight (plan.js flightState): the ball's pitch and roll,
// where each tape's window lies along it, the fuel bar's height, the gear lamps, the program and the
// registers of the guidance computer, how red the lights are, the seat's swing in its yoke.
export function readouts(s = flightState()) {
  return {
    ball: [-(s.pitch ?? 0) - s.sway[0] * 6, s.sway[1] * 6],
    alt: altAt(s.alt) - TAPE.show / 2,
    rate: rateAt(s.rate) - TAPE.show / 2,
    fuel: clamp(s.fuel),
    gear: !!s.gear,
    prog: String(s.prog).padStart(2, '0'),
    registers: [Math.min(99999, Math.round(s.alt)), Math.round(s.rate * 10), Math.round(s.fuel * 1000)],
    burn: ((b) => b * b * (3 - 2 * b))(clamp(s.main / 0.3)),   // deck.js's curve, which turns the shared strip red
    swing: clamp(-0.3 * Math.sin(s.pitch ?? 0), -0.3, 0.3),
    active: s.phase !== 'docked',
  };
}

// The guidance computer's display, 0.164 by 0.19 m: the status lamps, PROG, VERB, NOUN and the three
// registers (altitude, rate, fuel), in green segments on black.
function drawDisplay(pen, w, h, value) {
  const v = value ?? { prog: '00', registers: [0, 0, 920], active: false };
  pen.fillStyle = '#0B0D0F';
  pen.fillRect(0, 0, w, h);
  const cell = (x, y, ww, hh, words, lit, colour) => {
    pen.fillStyle = lit ? colour : '#22272C';
    pen.fillRect(x, y, ww, hh);
    label(pen, words, x + ww / 2, y + hh / 2 + 1, ww * 0.9, hh * 0.55, { color: lit ? '#101010' : '#5F6870' });
  };
  cell(w * 0.04, h * 0.03, w * 0.28, h * 0.1, 'COMP ACTY', v.active, INK.green);
  cell(w * 0.36, h * 0.03, w * 0.28, h * 0.1, 'UPLINK', false, INK.amber);
  cell(w * 0.68, h * 0.03, w * 0.28, h * 0.1, 'PROG', v.prog !== '00', INK.amber);
  const seg = (words, x, y, wide, px) => label(pen, words, x, y, wide, px, { color: INK.green, family: MONO, align: 'right' });
  const small = (words, x, y) => label(pen, words, x, y, w * 0.26, h * 0.05, { color: INK.dim });
  small('PROG', w * 0.82, h * 0.18);
  seg(v.prog, w * 0.95, h * 0.27, w * 0.26, h * 0.12);
  small('VERB', w * 0.18, h * 0.38);
  small('NOUN', w * 0.82, h * 0.38);
  seg(v.active ? '06' : '37', w * 0.32, h * 0.47, w * 0.26, h * 0.12);
  seg(v.active ? '60' : '00', w * 0.95, h * 0.47, w * 0.26, h * 0.12);
  pen.fillStyle = '#2A3036';
  for (const y of [0.55, 0.69, 0.83]) pen.fillRect(w * 0.05, h * y, w * 0.9, 2);
  v.registers.forEach((n, i) => {
    const digits = String(Math.min(99999, Math.abs(n))).padStart(5, '0');
    seg(`${n < 0 ? '-' : '+'}${digits}`, w * 0.95, h * (0.63 + i * 0.14), w * 0.88, h * 0.12);
  });
}

// The mission clock, 0.196 by 0.024 m: hours, minutes and seconds in red, its label in a cell of its
// own, the figures kept inside the bezel.
function drawClock(pen, w, h, value) {
  const seconds = Math.max(0, Math.floor(value ?? 0));
  const hhh = String(Math.floor(seconds / 3600) % 1000).padStart(3, '0');
  const mm = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  pen.fillStyle = '#080A0B';
  pen.fillRect(0, 0, w, h);
  label(pen, 'MET', w * 0.1, h / 2 + 1, w * 0.14, h * 0.5, { color: INK.dim });
  label(pen, `${hhh}:${mm}:${ss}`, w * 0.95, h / 2 + 2, w * 0.76, h * 0.86, { color: '#FF5A36', family: MONO, align: 'right' });
}

///////////////
// Building the deck
///////////////

// The lamps' power at rest, and in a burn: how far the overhead lamps dim as they go red, and how far
// the faces' backlight comes up to hold the panel's colours.
const LIGHTING = { over: 5, low: 2.2, dim: 0.72, backlit: 0.8 };

// Materials of this deck's own, which do not change and are few: the red abort guard, the red
// cords, the pencil, the extinguisher.
const OWN = {
  guard: new THREE.MeshStandardMaterial({ color: '#C2362B', roughness: 0.5, metalness: 0.1 }),
  cord: new THREE.MeshStandardMaterial({ color: '#B8322A', roughness: 0.6 }),
  pencil: new THREE.MeshStandardMaterial({ color: '#E8B020', roughness: 0.6 }),
  extinguisher: new THREE.MeshStandardMaterial({ color: '#B8322A', roughness: 0.4, metalness: 0.2 }),
};

// The room's shell: the eight walls with the canopy's openings, the floor round the ladder's well,
// the domed overhead (a cove springing from the walls' top to the flat round the light well), the
// ribs at every corner and up the cove, the skirting.
function room(b) {
  const walls = {};
  for (const pane of PANES) (walls[pane.side] ??= []).push([pane.u[0], pane.u[1], pane.v[0], pane.v[1]]);
  shell({ wall: b.panel, floor: b.floor, ceiling: b.ceiling }, 'flight', { y: F, top: RIM, walls, floorHoles: [corners(WELL)], ceiling: false });
  // The cove: from the walls' top up and in to the flat overhead, in the quilted padding.
  const inner = octagon(INNER.half, INNER.corner);
  for (let i = 0; i < 8; i += 1) {
    const j = (i + 1) % 8;
    const [a, c] = [OCT[i], OCT[j]];
    const [p, q] = [inner[i], inner[j]];
    const slope = Math.hypot((a[0] + c[0] - p[0] - q[0]) / 2, TOP - RIM, (a[1] + c[1] - p[1] - q[1]) / 2);
    const long = Math.hypot(c[0] - a[0], c[1] - a[1]);
    quad(b.padding, [[a[0], RIM, a[1]], [c[0], RIM, c[1]], [q[0], TOP, q[1]], [p[0], TOP, p[1]]], [-(a[0] + c[0]), -1.2, -(a[1] + c[1])], [[0, 0], [long, 0], [long * 0.8, slope], [long * 0.2, slope]]);
    // A rib up each corner of the cove, and one round its edge at the flat.
    rod(b.rib, [a[0] * 0.985, RIM - 0.01, a[1] * 0.985], [p[0] * 0.99, TOP - 0.01, p[1] * 0.99], 0.028, 14);
    rod(b.rib, [p[0] * 0.995, TOP - 0.015, p[1] * 0.995], [q[0] * 0.995, TOP - 0.015, q[1] * 0.995], 0.02, 12);
  }
  // The flat of the overhead, with the light well's splayed mouth cut out of it.
  const [hx, hz] = OVER_HALF.map((v) => v + SPLAY);
  const oz = OVER.at[2];
  plate(b.ceiling, inner, TOP, -1, [[[-hx, oz - hz], [hx, oz - hz], [hx, oz + hz], [-hx, oz + hz]]]);
  // The ribs up the walls at every corner: at the +z corners they are the canopy's pillars.
  for (const [x, z] of OCT) {
    const n = unit([-x, 0, -z]);
    const r = [-n[2], 0, n[0]];
    block(b.rib, [x + n[0] * 0.03, (F + RIM) / 2, z + n[2] * 0.03], [r, [0, 1, 0], n], [0.05, (RIM - F) / 2, 0.03], ['-w']);
  }
  // The skirting at the floor, the trim under the cove.
  skirting(b.rib, 'flight', F + 0.04, 0.08, 0.025);
  skirting(b.trim, 'flight', RIM - 0.015, 0.03, 0.02);
}

// A window's surround: one cast frame round an opening `w` by `h`, `s` wide and `d` proud of the wall,
// its corners rounded inside and out (30) and its edges eased.
function surround(into, f, w, h, s, d) {
  const outline = (shape, x, y, r) => {
    shape.moveTo(x - r, -y);
    for (const [cx, cy, t] of [[x - r, r - y, -PI / 2], [x - r, y - r, 0], [r - x, y - r, PI / 2], [r - x, r - y, PI]]) shape.absarc(cx, cy, r, t, t + PI / 2, false);
    return shape;
  };
  const shape = outline(new THREE.Shape(), w / 2 + s, h / 2 + s, 0.05);
  shape.holes.push(outline(new THREE.Path(), w / 2, h / 2, 0.035));
  const e = 0.006;
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d - e, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2, curveSegments: 5 });
  cast(into, geometry, new THREE.Matrix4().makeBasis(V3(f.r), V3(f.u), V3(f.n)).setPosition(V3(f.at)));
}

// One glazed opening: its jamb out through the hull, the pane at its outer end (a window onto
// outside), the glazing bead round the pane, and the bolted surround on the wall.
function glaze(zone, b, f, w, h, name) {
  const corner = (i, j, c) => on(f, (i * w) / 2, (j * h) / 2, c);
  quad(b.panel, [corner(-1, 1, 0), corner(1, 1, 0), corner(1, 1, -REVEAL), corner(-1, 1, -REVEAL)], f.u.map((x) => -x));
  quad(b.panel, [corner(-1, -1, 0), corner(1, -1, 0), corner(1, -1, -REVEAL), corner(-1, -1, -REVEAL)], f.u);
  quad(b.panel, [corner(-1, -1, 0), corner(-1, 1, 0), corner(-1, 1, -REVEAL), corner(-1, -1, -REVEAL)], f.r);
  quad(b.panel, [corner(1, -1, 0), corner(1, 1, 0), corner(1, 1, -REVEAL), corner(1, -1, -REVEAL)], f.r.map((x) => -x));
  const pane = put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic('#A8C6D8', { opacity: 0.12, fog: false })), f, 0, 0, -REVEAL + 0.012);
  pane.userData.outside = 'window';
  pane.name = `hn-${name}`;
  zone.add(pane);
  // The bead round the glass, dark rubber.
  const bead = 0.018;
  const c = -REVEAL + 0.02;
  slab(b.dark, f, 0, h / 2 - bead / 2, c, w, bead, 0.016);
  slab(b.dark, f, 0, -h / 2 + bead / 2, c, w, bead, 0.016);
  slab(b.dark, f, -w / 2 + bead / 2, 0, c, bead, h - 2 * bead, 0.016);
  slab(b.dark, f, w / 2 - bead / 2, 0, c, bead, h - 2 * bead, 0.016);
  // The surround: a flat frame round the opening on the wall, a bolt every 10 cm or so.
  const s = BEZEL;
  const d = 0.022;
  surround(b.steel, f, w, h, s, d);
  const along = Math.max(2, Math.round((w + s) / 0.1));
  const up = Math.max(2, Math.round((h + s) / 0.1));
  for (let i = 0; i <= along; i += 1) {
    const a = -(w + s) / 2 + ((w + s) * i) / along;
    bolt(b.dark, f, a, (h + s) / 2, d);
    bolt(b.dark, f, a, -(h + s) / 2, d);
  }
  for (let j = 1; j < up; j += 1) {
    const v = -(h + s) / 2 + ((h + s) * j) / up;
    bolt(b.dark, f, -(w + s) / 2, v, d);
    bolt(b.dark, f, (w + s) / 2, v, d);
  }
  return pane;
}

// The canopy's five panes in the walls, the sills and ducts under the chin windows, grab rails each
// side of the centre pane; the overhead window up its light well, with the lamps that light the well.
function canopy(zone, b, glow) {
  const panes = PANES.map((pane) => {
    const { f, w, h } = paneFrame(pane);
    return glaze(zone, b, f, w, h, pane.name);
  });
  // Grab rails each side of the centre pane, standing off the wall (frame 30).
  for (const x of [0.86, -0.86]) {
    pipe(b.rail, [[x, F + 1.2, H], [x, F + 1.2, H - 0.06], [x, F + 2.05, H - 0.06], [x, F + 2.05, H]], 0.016, 14);
  }
  // The overhead window: the light well's four sides splayed down and out from the pane to the flat,
  // so they face the lamps under them; its pane; its surround on the flat; and the two lamp strips
  // along the well's mouth that light it.
  const [hx, hz] = OVER_HALF;
  const [mx, mz] = OVER_HALF.map((v) => v + SPLAY);
  const oz = OVER.at[2];
  const side = (a, c, p, q, facing) => quad(b.padding, [[a[0], TOP, a[1]], [c[0], TOP, c[1]], [q[0], WELLTOP, q[1]], [p[0], WELLTOP, p[1]]], facing, [[0, 0], [1, 0], [1, 0.3], [0, 0.3]]);
  const tilt = -SPLAY / (WELLTOP - TOP);
  side([-mx, oz - mz], [mx, oz - mz], [-hx, oz - hz], [hx, oz - hz], [0, tilt, 1]);
  side([-mx, oz + mz], [mx, oz + mz], [-hx, oz + hz], [hx, oz + hz], [0, tilt, -1]);
  side([-mx, oz - mz], [-mx, oz + mz], [-hx, oz - hz], [-hx, oz + hz], [1, tilt, 0]);
  side([mx, oz - mz], [mx, oz + mz], [hx, oz - hz], [hx, oz + hz], [-1, tilt, 0]);
  const top = frame([0, WELLTOP - 0.01, oz], [1, 0, 0], [0, 0, 1]);
  const pane = put(new THREE.Mesh(new THREE.PlaneGeometry(2 * hx - 0.04, 2 * hz - 0.04), basic('#A8C6D8', { opacity: 0.12, fog: false })), top);
  pane.userData.outside = 'window';
  pane.name = 'hn-overhead-window';
  zone.add(pane);
  const s = BEZEL;
  surround(b.steel, OVER, 2 * mx, 2 * mz, s, 0.022);
  for (let i = 0; i <= 8; i += 1) {
    const a = -mx - s / 2 + ((2 * mx + s) * i) / 8;
    bolt(b.dark, OVER, a, mz + s / 2, 0.022);
    bolt(b.dark, OVER, a, -mz - s / 2, 0.022);
  }
  for (let j = 1; j < 9; j += 1) {
    const v = -mz - s / 2 + ((2 * mz + s) * j) / 9;
    bolt(b.dark, OVER, -mx - s / 2, v, 0.022);
    bolt(b.dark, OVER, mx + s / 2, v, 0.022);
  }
  for (const c of [hz - 0.012, -hz + 0.012]) slab(b.dark, top, 0, c, 0.01, 2 * hx, 0.024, 0.02);
  for (const a of [hx - 0.012, -hx + 0.012]) slab(b.dark, top, a, 0, 0.01, 0.024, 2 * hz - 0.048, 0.02);
  const strips = bin();
  for (const x of [-mx + 0.012, mx - 0.012]) quad(strips, [[x, TOP + 0.012, oz - mz + 0.08], [x, TOP + 0.012, oz + mz - 0.08], [x * 0.985, TOP + 0.05, oz + mz - 0.08], [x * 0.985, TOP + 0.05, oz - mz + 0.08]], [-x, -0.4, 0]);
  mesh(zone, strips, glow, 'hn-flight-well-lamps');
  return [...panes, pane];
}

// The sills under the chin windows, in the bottom corners of the view from the seat: stowage boxes to
// the plan's blocks, their lids and fronts drawn with their stencils (the survival kit on the
// pilot's left, charts and film on the right), the lids' hinges and the latches on their fronts
// modelled, and the foot bar in front of each, where a pilot standing at the chin window hooks a toe
// (the LM's crew stood at their windows held by foot restraints, 26 and 28).
function sills(zone, b) {
  const [z0, top] = [1.55, F + 0.2];
  const decals = bin();
  const uvOf = ([x, y, w, h]) => [x / STOW.w, 1 - (y + h) / STOW.h, (x + w) / STOW.w, 1 - y / STOW.h];
  const decal = (f, w, h, [u0, v0, u1, v1]) => quad(decals, [on(f, -w / 2, -h / 2), on(f, w / 2, -h / 2), on(f, w / 2, h / 2), on(f, -w / 2, h / 2)], f.n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  for (const s of [1, -1]) {
    const cx = s * 1.125;
    block(b.panel, [cx, F + 0.1, (z0 + H) / 2], SQUARE, [0.325, 0.1, (H - z0) / 2], ['-v']);
    decal(frame([cx, top + 0.002, (z0 + H) / 2], [-1, 0, 0], [0, 0, 1]), 0.65, H - z0, uvOf(STOW.lid(s)));
    decal(frame([cx, F + 0.1, z0 - 0.002], [-1, 0, 0], [0, 1, 0]), 0.65, 0.2, uvOf(STOW.front(s)));
    // The lid's hinge along its back edge, and its two latches.
    rod(b.steel, [cx - 0.3, top + 0.008, H - 0.06], [cx + 0.3, top + 0.008, H - 0.06], 0.009, 6);
    for (const dx of [0.195, -0.195]) {
      pad(b.dark, [cx + dx, F + 0.125, z0 - 0.011], SQUARE, [0.026, 0.024, 0.01], 0.004);
      pad(b.steel, [cx + dx, F + 0.158, z0 - 0.018], SQUARE, [0.012, 0.02, 0.006], 0.003);
    }
    // The foot bar on its two stand-offs.
    rod(b.rail, [s * 0.86, F + 0.08, z0 - 0.06], [s * 1.38, F + 0.08, z0 - 0.06], 0.014, 6);
    for (const x of [0.9, 1.34]) rod(b.rail, [s * x, F + 0.08, z0 - 0.06], [s * x, F + 0.08, z0], 0.011, 5);
  }
  const map = canvasTex(STOW.w, STOW.h, drawStowage);
  const material = drawn(map, 0.12);
  mesh(zone, decals, material, 'hn-flight-sills');
  return material;
}

// The console under the canopy: its body, narrow at the seat and widening to the wall so the chin
// windows show past it; the shelf with its lip over the face under it; the main panel rising from
// the shelf's back; the glare shield over it to the canopy's sill; the instruments' raised bezels;
// the toggles and breakers of the face under the shelf; the red cords along the sill (frame 27).
function consoleBody(zone, b) {
  const [z0, z1] = C.z;
  const w0 = WIDE(z0);
  const w1 = WIDE(z1);
  const wl = WIDE(LIP.z);
  const wt = WIDE(LIP.top);
  // The sides, under the shelf the whole way and up to the top behind the main panel; the kick
  // plate under the face.
  for (const s of [1, -1]) {
    quad(b.desk, [[s * w0, F, z0], [s * w1, F, z1], [s * w1, SHELF, z1], [s * w0, SHELF, z0]], [s, 0, -0.2]);
    quad(b.desk, [[s * wl, SHELF, LIP.z], [s * w1, SHELF, z1], [s * w1, DECK_TOP, z1], [s * wt, DECK_TOP, LIP.top]], [s, 0, -0.2]);
  }
  quad(b.desk, [[-w0, F, z0], [w0, F, z0], [w0, F + 0.12, z0], [-w0, F + 0.12, z0]], [0, 0, -1]);
  // Two moulded panels let into each side, and one along the glare shield.
  for (const s of [1, -1]) {
    const way = unit([s * (w1 - w0), 0, z1 - z0]);
    const long = Math.hypot(w1 - w0, z1 - z0);
    // Its corners turned: up the face, back along the glare shield's edge.
    rod(b.desk, [s * w0, F, z0], [s * w0, SHELF - 0.02, z0], 0.009, 12);
    rod(b.desk, [s * wt, DECK_TOP - 0.002, LIP.top], [s * w1, DECK_TOP - 0.002, z1], 0.009, 12);
    for (const q of [0.26, 0.74]) {
      const at = [s * (w0 + (w1 - w0) * q), F + 0.4, z0 + (z1 - z0) * q];
      pad(b.desk, at, [way, [0, 1, 0], cross(way, [0, 1, 0])], [long * 0.21, 0.32, 0.01], 0.008);
    }
  }
  pad(b.desk, [0, DECK_TOP, (LIP.top + z1) / 2 - 0.03], SQUARE, [wt - 0.05, 0.008, (z1 - LIP.top) / 2 - 0.12], 0.007);
  // The shelf, a slab with its lip standing out over the face under it; its rounded front edge.
  pad(b.desk, [0, SHELF - 0.012, (LIP.front + LIP.z) / 2], SQUARE, [w0 + 0.02, 0.012, (LIP.z - LIP.front) / 2], 0.008);
  rod(b.trim, [-w0 - 0.02, SHELF - 0.012, LIP.front], [w0 + 0.02, SHELF - 0.012, LIP.front], 0.013, 6);
  // The glare shield over the main panel and on to the canopy's sill, and the hood over the main
  // panel's top edge.
  quad(b.desk, [[-wt, DECK_TOP, LIP.top], [wt, DECK_TOP, LIP.top], [w1, DECK_TOP, z1], [-w1, DECK_TOP, z1]], [0, 1, 0]);
  pad(b.desk, [0, DECK_TOP + 0.012, LIP.top - 0.005], SQUARE, [wt + 0.01, 0.012, 0.025], 0.0115);
  // The faces: the main panel and the face under the shelf.
  face(zone, DASH, 0, 0, DASH_W, DASH_H, drawDash, { ppm: 1150, glow: 0.5, name: 'hn-flight-panel' });
  face(zone, LOWER, 0, 0, LOWER_W, LOWER_H, drawLower, { ppm: 640, glow: 0.42, name: 'hn-flight-lower' });
  // The ball's octagonal bezel, raised; frames round the tapes, the display and the screen.
  for (let i = 0; i < 8; i += 1) {
    const t = (i / 8) * TAU;
    const radial = [Math.cos(t), Math.sin(t)];
    const r = 0.092;
    block(b.steel, on(DASH, AT.ball[0] + radial[0] * r, AT.ball[1] + radial[1] * r, 0.01), [across(DASH, -radial[1], radial[0]), across(DASH, radial[0], radial[1]), DASH.n], [0.039, 0.012, 0.01], ['-w']);
  }
  for (const [a, c, w, h] of [[...AT.alt, TAPE.w, TAPE.h], [...AT.rate, TAPE.w, TAPE.h], [...AT.fuel, 0.032, TAPE.h], [...AT.dsky, 0.17, 0.196], [...AT.screen, 0.214, 0.122]]) {
    const e = 0.007;
    slab(b.steel, DASH, a, c + h / 2 + e / 2, 0.006, w + 2 * e, e, 0.012, ['-w']);
    slab(b.steel, DASH, a, c - h / 2 - e / 2, 0.006, w + 2 * e, e, 0.012, ['-w']);
    slab(b.steel, DASH, a - w / 2 - e / 2, c, 0.006, e, h, 0.012, ['-w']);
    slab(b.steel, DASH, a + w / 2 + e / 2, c, 0.006, e, h, 0.012, ['-w']);
  }
  // The guarded toggles of the face under the shelf, the plain switch row, the breakers.
  for (const { x, y } of TOGGLE1) toggle(b, x, y, true);
  for (const { x, y } of TOGGLE2.slice(1)) toggle(b, x, y, false);
  for (const y of BREAKERS.rows) {
    for (let i = 0; i < BREAKERS.count; i += 1) {
      const x = BREAKERS.x(i);
      block(b.dark, [x, y, z0 - 0.009], SQUARE, [0.007, 0.007, 0.009], ['+w']);
      block(b.white, [x, y, z0 - 0.003], SQUARE, [0.0095, 0.0095, 0.003], ['+w']);
    }
  }
  // The red cords looped along the canopy's sill and down the pillar on the pilot's right.
  const cords = bin();
  pipe(cords, [[0.7, DECK_TOP + 0.05, z1 - 0.02], [0.5, DECK_TOP + 0.012, z1 - 0.08], [0.15, DECK_TOP + 0.012, z1 - 0.12], [-0.2, DECK_TOP + 0.012, z1 - 0.1], [-0.55, DECK_TOP + 0.012, z1 - 0.07], [-0.7, DECK_TOP + 0.05, z1 - 0.02]], 0.009, 6);
  pipe(cords, [[-1.36, F + 2.2, 1.98], [-1.35, F + 1.6, 1.97], [-1.3, F + 1.12, 1.97], [-0.95, F + 1.02, 1.98]], 0.008, 6);
  mesh(zone, cords, OWN.cord, 'hn-flight-cords');
}

// A toggle on the face under the shelf at [x, y]: its nut, its bat sticking out toward the pilot
// and tipped up, and for a guarded one the two cheeks and the bar of its guard.
function toggle(b, x, y, guarded) {
  const z = C.z[0];
  block(b.dark, [x, y, z - 0.006], SQUARE, [0.011, 0.011, 0.006], ['+w']);
  rod(b.rail, [x, y, z - 0.012], [x, y + 0.012, z - 0.04], 0.004, 5);
  if (!guarded) return;
  for (const s of [-1, 1]) block(b.steel, [x + s * 0.018, y + 0.004, z - 0.022], SQUARE, [0.002, 0.016, 0.022]);
  rod(b.steel, [x - 0.018, y + 0.016, z - 0.044], [x + 0.018, y + 0.016, z - 0.044], 0.003, 4);
}

// A rack panel's switch at [x, y] of the frame `f`: its nut and its bat, thrown up.
function bat(b, f, x, y, c) {
  pad(b.dark, on(f, x, y, c + 0.003), [f.r, f.u, f.n], [0.013, 0.013, 0.005], 0.004);
  rod(b.rail, on(f, x, y, c + 0.006), on(f, x, y + 0.017, c + 0.036), 0.0052, 10);
}

// The instruments that move, in the main panel's frame: the ball, the tapes, the fuel bar, the gear
// lamps, the landing lights' and abort lamps, the guidance computer's display, the clock and the
// flank camera's screen.
function instruments(zone) {
  const own = {};
  // The attitude ball, turning behind its bezel; the fixed index in front of it, amber.
  const skin = canvasTex(512, 256, drawBall);
  const holder = put(new THREE.Group(), DASH, AT.ball[0], AT.ball[1], -0.028);
  own.ball = new THREE.Mesh(new THREE.SphereGeometry(0.074, 32, 18), new THREE.MeshStandardMaterial({ map: skin, emissive: 0xffffff, emissiveMap: skin, emissiveIntensity: 0.4, roughness: 0.75, metalness: 0.05 }));
  own.ball.name = 'hn-flight-ball';
  holder.add(own.ball);
  zone.add(holder);
  const index = bin();
  slab(index, DASH, AT.ball[0], AT.ball[1], 0.05, 0.07, 0.006, 0.003);
  slab(index, DASH, AT.ball[0], AT.ball[1] - 0.012, 0.05, 0.006, 0.02, 0.003);
  slab(index, DASH, AT.ball[0], AT.ball[1] + 0.04, 0.05, 0.003, 0.04, 0.002);
  mesh(zone, index, basic(INK.amber, { fog: false }), 'hn-flight-ball-index');
  // The tapes, each a strip of its scale moved behind its window.
  const tape = (at, marks, place, name) => {
    const map = canvasTex(...TAPE_PX, drawTape(marks, place));
    map.repeat.set(1, TAPE.show);
    const made = put(new THREE.Mesh(new THREE.PlaneGeometry(TAPE.w, TAPE.h), new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.5, roughness: 0.6 })), DASH, at[0], at[1], 0.003);
    made.name = name;
    zone.add(made);
    return map;
  };
  own.alt = tape(AT.alt, ALT_MARKS, altAt, 'hn-flight-alt');
  own.rate = tape(AT.rate, RATE_MARKS, rateAt, 'hn-flight-rate');
  // Fuel: a bar rising from the foot of its window.
  const bar = new THREE.PlaneGeometry(0.024, TAPE.h);
  bar.translate(0, TAPE.h / 2, 0);
  own.fuel = put(new THREE.Mesh(bar, basic('#79D98F', { fog: false })), DASH, AT.fuel[0], AT.fuel[1] - TAPE.h / 2, 0.003);
  own.fuel.name = 'hn-flight-fuel';
  zone.add(own.fuel);
  // The gear lamps, one lens for each fin, lit green while the legs are down and locked.
  const gear = bin();
  for (let i = 0; i < 3; i += 1) slab(gear, DASH, AT.gear[0] + i * 0.045, AT.gear[1], 0.006, 0.032, 0.024, 0.012, ['-w']);
  own.gearLamp = basic(LAMPS.green, { fog: false });
  mesh(zone, gear, own.gearLamp, 'hn-flight-gear');
  const lens = (at, colour, name) => {
    const into = bin();
    slab(into, DASH, at[0], at[1], 0.006, 0.052, 0.026, 0.012, ['-w']);
    const material = basic(colour, { fog: false });
    mesh(zone, into, material, name);
    return material;
  };
  own.landingLamp = lens(AT.landing, '#2A2E33', 'hn-flight-landing-lamp');
  own.abortLamp = lens(AT.abort, '#3A1C1A', 'hn-flight-abort-lamp');
  // The guidance computer's display and the mission clock.
  own.display = liveFace(zone, DASH, AT.dsky[0], AT.dsky[1], 0.164, 0.19, 1400, drawDisplay, 'hn-flight-dsky');
  own.clock = liveFace(zone, DASH, AT.clock[0], AT.clock[1], 0.196, 0.024, 2400, drawClock, 'hn-flight-clock');
  // The flank camera's screen, which also shows the sessions.
  const screen = put(new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.118), basic(INK.glass, { fog: false })), DASH, AT.screen[0], AT.screen[1], 0.003);
  screen.userData.outside = 'screen';
  screen.name = 'hn-monitor';
  zone.add(screen);
  return own;
}

// What is on the shelf: the guidance computer's keypad on its sloped block, the take-off lever, the
// home selector and the abort switch under its guard; the landing lights' switch on the face under
// the shelf; the lamp under the shelf's lip.
function shelf(zone, b, own) {
  // The keypad's block and its face with the keys drawn; the keys' raised rims over them, which
  // press in together.
  slab(b.desk, KEYS, 0, 0, -0.03, 0.235, 0.195, 0.06, ['-w']);
  face(zone, KEYS, 0, 0, 0.22, 0.18, drawKeys, { ppm: 1400, glow: 0.22, name: 'hn-flight-keypad-face' });
  const keys = bin();
  KEYROWS.forEach((row, r) => row.forEach((_, i) => {
    const s = KEY.size;
    const [a, c] = [(i - 3) * KEY.pitch, KEY.rows[r]];
    for (const [da, db, w, h] of [[0, s / 2, s, 0.002], [0, -s / 2, s, 0.002], [-s / 2, 0, 0.002, s], [s / 2, 0, 0.002, s]]) slab(keys, KEYS, a + da, c + db, 0.007, w + 0.002, h + 0.002, 0.008, ['-w']);
  }));
  own.keys = new THREE.Group();
  mesh(own.keys, keys, surfaces().steel, 'hn-flight-keys');
  zone.add(own.keys);
  hitBox(zone, 'hn-keypad', 0.24, 0.1, 0.2, KEYS.at[0], KEYS.at[1] + 0.02, KEYS.at[2]);
  // The take-off lever: a T-handle on a stalk in its gate, on the pilot's right.
  own.lever = new THREE.Group();
  own.lever.position.set(-0.43, SHELF, 1.15);
  const stalk = bin();
  rod(stalk, [0, 0, 0], [0, 0.085, -0.015], 0.008, 6);
  rod(stalk, [-0.03, 0.085, -0.015], [0.03, 0.085, -0.015], 0.011, 6);
  const grip = bin();
  for (const s of [-1, 1]) rod(grip, [s * 0.028, 0.085, -0.015], [s * 0.047, 0.085, -0.015], 0.014, 8);
  mesh(own.lever, stalk, surfaces().rail, 'hn-takeoff-stalk');
  mesh(own.lever, grip, surfaces().trim, 'hn-takeoff-grip');
  zone.add(own.lever);
  slab(b.dark, frame([-0.43, SHELF + 0.003, 1.15], [1, 0, 0], [0, 0, -1]), 0, 0, 0, 0.07, 0.12, 0.006, ['-w']);
  hitBox(zone, 'hn-takeoff', 0.12, 0.12, 0.14, -0.43, SHELF + 0.06, 1.15);
  // The home selector: a knob with a pointer on its round plinth, on the pilot's left.
  own.knob = new THREE.Group();
  own.knob.position.set(0.43, SHELF, 1.15);
  const k = bin();
  rod(k, [0, 0, 0], [0, 0.012, 0], 0.03, 10);
  rod(k, [0, 0.012, 0], [0, 0.034, 0], 0.016, 8);
  block(k, [0, 0.03, -0.012], SQUARE, [0.006, 0.008, 0.022]);
  mesh(own.knob, k, surfaces().dark, 'hn-home-knob');
  zone.add(own.knob);
  hitBox(zone, 'hn-home', 0.1, 0.08, 0.1, 0.43, SHELF + 0.04, 1.15);
  // The abort switch under its hinged red guard, at the middle of the shelf.
  slab(b.dark, frame([0.02, SHELF + 0.004, 1.12], [1, 0, 0], [0, 0, -1]), 0, 0, 0, 0.08, 0.07, 0.008, ['-w']);
  rod(b.rail, [0.02, SHELF + 0.008, 1.12], [0.02, SHELF + 0.03, 1.105], 0.005, 5);
  own.guard = new THREE.Group();
  own.guard.position.set(0.02, SHELF + 0.01, 1.15);
  const cover = bin();
  block(cover, [0, 0.025, -0.03], SQUARE, [0.03, 0.002, 0.03]);
  for (const s of [-1, 1]) block(cover, [s * 0.03, 0.0125, -0.03], SQUARE, [0.002, 0.0125, 0.03]);
  block(cover, [0, 0.0125, -0.06], SQUARE, [0.03, 0.0125, 0.002]);
  mesh(own.guard, cover, OWN.guard, 'hn-abort-guard');
  zone.add(own.guard);
  hitBox(zone, 'hn-abort', 0.1, 0.07, 0.1, 0.02, SHELF + 0.03, 1.12);
  // The landing lights' switch: a long bat on the face under the shelf, thrown up for on.
  const [first] = TOGGLE2;
  own.landing = new THREE.Group();
  own.landing.position.set(first.x, first.y, C.z[0] - 0.008);
  const bat = bin();
  block(bat, [0, 0, 0.002], SQUARE, [0.013, 0.013, 0.006], ['+w']);
  rod(bat, [0, 0, -0.004], [0, 0, -0.032], 0.0055, 6);
  mesh(own.landing, bat, surfaces().rail, 'hn-landing-bat');
  own.landing.rotation.x = -0.45;
  zone.add(own.landing);
  hitBox(zone, 'hn-landing-lights', 0.07, 0.07, 0.08, first.x, first.y, C.z[0] - 0.03);
  // The lamp under the shelf's lip that lights the pilot's knees and the floor.
  const lip = bin();
  quad(lip, [[-0.4, SHELF - 0.025, LIP.front + 0.01], [0.4, SHELF - 0.025, LIP.front + 0.01], [0.4, SHELF - 0.025, C.z[0] - 0.005], [-0.4, SHELF - 0.025, C.z[0] - 0.005]], [0, -1, 0]);
  mesh(zone, lip, lamps().ring, 'hn-flight-lip-lamp');
}

// The seats' own materials, made once: the quilted cover of the cushions (each cushion's colour on its
// corners), the harness webbing, and the seats' metal and moulded parts (their colours on their
// corners), so a seat draws in three calls.
let FIT = null;
function fittings() {
  if (FIT) return FIT;
  const quilt = canvasTex(256, 256, drawQuilt);
  quilt.wrapS = THREE.RepeatWrapping;
  quilt.wrapT = THREE.RepeatWrapping;
  quilt.repeat.set(6, 6);
  const web = canvasTex(128, 32, drawWebbing);
  web.wrapS = THREE.RepeatWrapping;
  const stuffing = relief(quilt.image, { strength: 2.4, wrap: true });
  FIT = {
    cushion: new THREE.MeshStandardMaterial({ vertexColors: true, map: quilt, roughness: 0.92, metalness: 0 }),
    web: new THREE.MeshStandardMaterial({ color: SEATING.web, map: web, roughness: 0.85, metalness: 0 }),
    hard: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 }),
  };
  if (stuffing) {
    stuffing.wrapS = stuffing.wrapT = THREE.RepeatWrapping;
    stuffing.repeat.copy(quilt.repeat);
    FIT.cushion.normalMap = stuffing;
  }
  wear(FIT.cushion, HIDE);
  wear(FIT.web, WOVEN);
  wear(FIT.hard, BRUSHED);
  wear(OWN.guard, ENAMEL);
  wear(OWN.extinguisher, ENAMEL);
  wear(OWN.pencil, ENAMEL);
  wear(OWN.cord, WOVEN);
  return FIT;
}
const SEATING = {
  cushion: COLOURS.seat,     // the cushions' charcoal cover
  bolster: '#30353C',        // the bolsters and the shoulder pads, a shade darker
  head: '#A8392E',           // the red head pad, as on the lander trainers' seats (32, 33)
  web: '#6E5A9E',            // the harness webbing: the ship's purple, dulled
  frame: '#C9CDD1',          // the seat's tubes, bare metal
  boss: '#7E868E',           // the trunnion bosses and the buckle's body
  dark: '#2A2E34',           // the shell, the reel, the bases
  grip: '#737A82',           // the hand controllers' grey grips (30)
  boot: '#1B1E22',           // their rubber boots
  bright: '#D7DCE0',         // the buckle's face, the adjusters
};

// The seat's back leans back a little: up its face, and out of it toward the knees.
const BACK = unit([0, 1, -0.12]);
const BACK_N = unit(cross([1, 0, 0], BACK));
// A point on the back, about the seated eye: x across, v up its face from its middle, out from its
// middle plane.
const backAt = (x, v, out) => [x, -0.39 + BACK[1] * v + BACK_N[1] * out, -0.33 + BACK[2] * v + BACK_N[2] * out];
// The axes of a bolster on the back on side s, turned in toward the middle by `a`.
function inward(s, a) {
  const n = unit([-s * Math.sin(a), BACK_N[1] * Math.cos(a), BACK_N[2] * Math.cos(a)]);
  return [unit(cross(BACK, n)), BACK, n];
}

// What is the same on both seats, about the seated eye at `o` (the pilot facing +z): the pan with its
// bolsters and front roll; the back with its bolsters, its shell and the harness reel; the red head
// pad with its wings; and the five-point harness of an empty seat: the shoulder straps out of the reel
// over the back's top and down its face, through their pads, onto the pan; the lap belts from their
// anchors at the pan's sides over the bolsters; the crotch strap over the front roll; all to the
// rotary buckle at the pan's front.
function upholstery(h, o) {
  const P = (p) => add(p, o);
  const soft = (c, axes, half, e, colour) => {
    pad(h.soft, P(c), axes, half, Math.min(e * 1.5, 0.9 * Math.min(...half)));   // stuffed: rounder than it is flat
    tint(h.soft, colour);
  };
  const hard = (c, axes, half, e, colour) => {
    pad(h.hard, P(c), axes, half, e);
    tint(h.hard, colour);
  };
  const B3 = [[1, 0, 0], BACK, BACK_N];
  // The pan.
  soft([0, -0.735, -0.05], SQUARE, [0.18, 0.035, 0.21], 0.02, SEATING.cushion);
  for (const s of [-1, 1]) soft([s * 0.215, -0.722, -0.05], SQUARE, [0.045, 0.048, 0.21], 0.025, SEATING.bolster);
  soft([0, -0.728, 0.185], SQUARE, [0.255, 0.042, 0.04], 0.032, SEATING.bolster);
  hard([0, -0.781, -0.03], SQUARE, [0.262, 0.01, 0.26], 0.006, SEATING.dark);
  // The back, its bolsters turned in, its shell behind and the harness reel at its top.
  soft(backAt(0, 0, 0), B3, [0.17, 0.27, 0.03], 0.018, SEATING.cushion);
  for (const s of [-1, 1]) soft(backAt(s * 0.205, 0, 0.012), inward(s, 0.35), [0.04, 0.27, 0.05], 0.025, SEATING.bolster);
  hard(backAt(0, 0.0, -0.058), B3, [0.258, 0.31, 0.014], 0.008, SEATING.dark);
  hard(backAt(0, 0.2, -0.09), B3, [0.075, 0.045, 0.022], 0.01, SEATING.dark);
  // The head pad on its two posts, its wings turned in beside the head.
  soft(backAt(0, 0.4, 0), B3, [0.12, 0.075, 0.034], 0.026, SEATING.head);
  for (const s of [-1, 1]) {
    soft(backAt(s * 0.14, 0.4, 0.03), inward(s, 0.6), [0.022, 0.07, 0.048], 0.016, SEATING.head);
    tube(h.hard, [P(backAt(s * 0.07, 0.28, -0.04)), P(backAt(s * 0.07, 0.34, -0.03))], 0.011);
  }
  tint(h.hard, SEATING.frame);
  // The harness.
  const up = [0, 1, 0];
  const behind = BACK_N.map((x) => -x);
  for (const s of [-1, 1]) {
    strap(h.web, [backAt(s * 0.09, 0.2, -0.105), backAt(s * 0.088, 0.288, -0.045), backAt(s * 0.085, 0.292, 0.022), backAt(s * 0.08, 0.2, 0.034), backAt(s * 0.07, 0.0, 0.034), backAt(s * 0.058, -0.21, 0.034), [s * 0.05, -0.662, -0.258], [s * 0.04, -0.697, -0.2], [s * 0.025, -0.697, 0.02]].map(P), [behind, BACK, BACK_N, BACK_N, BACK_N, BACK_N, up, up], 0.046);
    soft(backAt(s * 0.08, 0.12, 0.046), B3, [0.032, 0.09, 0.012], 0.008, SEATING.bolster);
    strap(h.web, [[s * 0.262, -0.745, -0.2], [s * 0.262, -0.69, -0.18], [s * 0.225, -0.672, -0.14], [s * 0.17, -0.68, -0.08], [s * 0.11, -0.697, -0.02], [s * 0.035, -0.697, 0.04]].map(P), [[s, 0, 0], [s, 0.6, 0], up, up, up], 0.046);
    hard([s * 0.2, -0.668, -0.11], [unit([s * -0.4, 0, 1]), [0, 1, 0], unit([1, 0, s * 0.4])], [0.012, 0.006, 0.03], 0.003, SEATING.bright);
    hard([s * 0.262, -0.745, -0.2], SQUARE, [0.012, 0.022, 0.03], 0.005, SEATING.boss);
  }
  strap(h.web, [[0, -0.77, 0.229], [0, -0.684, 0.229], [0, -0.684, 0.16], [0, -0.697, 0.08]].map(P), [[0, 0, 1], up, up], 0.05);
  cast(h.hard, turned(0.04, 0.042, 0.016), place(P([0, -0.69, 0.05])));
  tint(h.hard, SEATING.boss);
  cast(h.hard, turned(0.022, 0.026, 0.012), place(P([0, -0.677, 0.05])));
  tint(h.hard, SEATING.bright);
}

// The hand controllers at the armrests' front ends (30): each on a base with a rubber boot; on the
// pilot's right (-x) rotation, a pistol grip leaning forward with its head, its hat switch and its
// trigger; on the left (+x) translation, a T-handle turned outboard.
function controllers(h) {
  for (const s of [-1, 1]) {
    pad(h.hard, [s * 0.33, -0.446, 0.09], SQUARE, [0.045, 0.014, 0.06], 0.006);
    tint(h.hard, SEATING.dark);
    cast(h.hard, boot(0.031, 0.021, 0.045), place([s * 0.33, -0.432, 0.095]));
    tint(h.hard, SEATING.boot);
  }
  const lean = 0.3;
  const v = [0, Math.cos(lean), Math.sin(lean)];
  const w = [0, -Math.sin(lean), Math.cos(lean)];
  const g0 = [-0.33, -0.39, 0.095];
  const along = (k, f = 0) => [g0[0], g0[1] + v[1] * k + w[1] * f, g0[2] + v[2] * k + w[2] * f];
  cast(h.hard, turned(0.017, 0.021, 0.1), place(along(0.05), lean, 0, 0, [1, 1, 1.35]));
  tint(h.hard, SEATING.grip);
  pad(h.hard, along(0.112, 0.008), [[1, 0, 0], v, w], [0.022, 0.018, 0.033], 0.008);
  tint(h.hard, SEATING.grip);
  cast(h.hard, turned(0.007, 0.008, 0.012), place(along(0.132, -0.008), lean));
  pad(h.hard, along(0.068, 0.027), [[1, 0, 0], v, w], [0.006, 0.014, 0.008], 0.003);
  tint(h.hard, SEATING.dark);
  // Translation: a short stalk and the handle across it, its knob outboard.
  cast(h.hard, turned(0.009, 0.011, 0.04), place([0.33, -0.368, 0.095]));
  tint(h.hard, SEATING.frame);
  cast(h.hard, turned(0.016, 0.016, 0.1), place([0.345, -0.342, 0.095], 0, 0, PI / 2 - 0.15, [1, 1, 1.2]));
  tint(h.hard, SEATING.grip);
  cast(h.hard, new THREE.SphereGeometry(0.02, 16, 12), place([0.395, -0.334, 0.095]));
  tint(h.hard, SEATING.dark);
}

// The helm seat (frames 32, 33; the XFY-1's tilting seat): the yoke fixed to the floor, two box-section
// arms rising behind the seat to their trunnion bosses at the pilot's ear line; and swinging in them
// the seat: its tubular frame, the upholstery and harness, the padded armrests with the hand
// controllers, the footrest bar and its tread.
function helmSeat(zone, b) {
  const [px, py, pz] = PIVOT;
  block(b.dark, [px, F + 0.02, pz - 0.12], SQUARE, [0.3, 0.02, 0.32], ['-v']);
  for (const s of [-1, 1]) {
    const x = px + s * 0.47;
    const run = [[px + s * 0.27, F + 0.04, pz - 0.38], [x, F + 0.3, pz - 0.5], [x, py - 0.25, pz - 0.42], [x, py - 0.04, pz - 0.06]];
    // Each arm one bar of box section, bent and not mitred, its flat side turned out of each length.
    sweep(b.steel, run, run.slice(1).map((p, i) => unit(cross(sub(p, run[i]), [1, 0, 0]))), 0.06, 0.04, 0.011, 0.07);
    pad(b.steel, [px + s * 0.4, F + 0.07, pz - 0.42], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.1, 0.05, 0.012], 0.006);
    // The boss: a drum round the bearing, chamfered at both ends so it does not read as a flat disc
    // from the seat, the pin's hub standing out of its inboard face, its cap and the ring of bolts
    // on its outboard face.
    const drum = [[0, -0.045], [0.046, -0.045], [0.052, -0.0425], [0.068, -0.029], [0.07, -0.023], [0.07, 0.023], [0.068, 0.029], [0.052, 0.0425], [0.046, 0.045], [0, 0.045]].map(([r, y]) => new THREE.Vector2(r, y));
    cast(b.steel, new THREE.LatheGeometry(drum, 36), place([x + s * 0.005, py, pz], 0, 0, PI / 2));
    cast(b.dark, turned(0.024, 0.03, 0.02), place([x - s * 0.05, py, pz], 0, 0, PI / 2));
    cast(b.dark, turned(0.044, 0.05, 0.03), place([x + s * 0.064, py, pz], 0, 0, PI / 2));
    for (let i = 0; i < 6; i += 1) {
      const t = (i / 6) * TAU + 0.3;
      cast(b.dark, new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6), place([x + s * 0.054, py + Math.cos(t) * 0.058, pz + Math.sin(t) * 0.058], 0, 0, PI / 2));
    }
  }
  // The seat, built about the pivot so it swings about the trunnion axis.
  const seat = new THREE.Group();
  seat.position.set(px, py, pz);
  const h = { soft: heap(), web: heap(), hard: heap() };
  upholstery(h, [0, 0, 0]);
  // The tubular frame: round the pan, up the back, the side frames up to the trunnion pins, and the
  // collars where the pins run in the bosses.
  tube(h.hard, [[0, -0.795, 0.2], [0.27, -0.795, 0.2], [0.27, -0.795, -0.3], [-0.27, -0.795, -0.3], [-0.27, -0.795, 0.2], [0, -0.795, 0.2]], 0.017);
  for (const s of [-1, 1]) {
    tube(h.hard, [[s * 0.27, -0.795, -0.3], [s * 0.272, -0.42, -0.36], [s * 0.262, -0.02, -0.405]], 0.017);
    tube(h.hard, [[s * 0.27, -0.795, 0.18], [s * 0.38, -0.3, 0.04], [s * 0.4, 0, 0]], 0.016);
    tube(h.hard, [[s * 0.272, -0.42, -0.36], [s * 0.38, -0.3, 0.04]], 0.013);
    tube(h.hard, [[s * 0.262, -0.02, -0.405], [s * 0.4, 0, 0]], 0.013);
    cast(h.hard, new THREE.SphereGeometry(0.021, 16, 12), place([s * 0.262, -0.02, -0.405]));   // the joint at the frame's top
    tube(h.hard, [[s * 0.27, -0.795, -0.2], [s * 0.33, -0.495, -0.2]], 0.012);
    tint(h.hard, SEATING.frame);
    cast(h.hard, turned(0.03, 0.03, 0.06), place([s * 0.42, 0, 0], 0, 0, PI / 2));
    tint(h.hard, SEATING.boss);
    // The armrest, padded, on its post.
    pad(h.soft, [s * 0.33, -0.47, -0.08], SQUARE, [0.038, 0.024, 0.15], 0.021);
    tint(h.soft, SEATING.bolster);
  }
  // The back's two cross tubes and the pocket with the checklist binder in it, seen from aft.
  for (const v of [-0.22, 0.2]) tube(h.hard, [backAt(-0.26, v, -0.085), backAt(0.26, v, -0.085)], 0.013);
  tint(h.hard, SEATING.frame);
  pad(h.hard, backAt(0, -0.05, -0.08), [[1, 0, 0], BACK, BACK_N], [0.16, 0.11, 0.008], 0.004);
  tint(h.hard, '#4A4F57');
  pad(h.hard, backAt(0.01, 0.03, -0.092), [[1, 0, 0], BACK, BACK_N], [0.12, 0.075, 0.006], 0.003);
  tint(h.hard, COLOURS.white);
  controllers(h);
  // The footrest: two struts down from the pan's front to a bar and its ribbed tread.
  for (const s of [-1, 1]) tube(h.hard, [[s * 0.2, -0.795, 0.2], [s * 0.2, -1.0, 0.58]], 0.012);
  tube(h.hard, [[-0.24, -1.0, 0.6], [0.24, -1.0, 0.6]], 0.016);
  tint(h.hard, SEATING.frame);
  const tread = [[1, 0, 0], unit([0, 1, 0.4]), unit([0, -0.4, 1])];
  pad(h.hard, [0, -1.03, 0.55], tread, [0.22, 0.006, 0.06], 0.003);
  tint(h.hard, SEATING.dark);
  for (let i = -2; i <= 2; i += 1) {
    pad(h.hard, add([0, -1.024, 0.55], tread[2].map((x) => x * i * 0.022)), tread, [0.2, 0.004, 0.005], 0.002);
    tint(h.hard, SEATING.boss);
  }
  const fit = fittings();
  painted(seat, h.soft, fit.cushion, 'hn-helm-cushion');
  painted(seat, h.web, fit.web, 'hn-helm-harness');
  painted(seat, h.hard, fit.hard, 'hn-helm-frame');
  zone.add(seat);
  hitBox(zone, 'hn-helm-seat', 0.7, 1.0, 0.8, LAYOUT.seat.at[0], F + 0.55, LAYOUT.seat.at[2]);
  return seat;
}

// The jump seat, aft on the port side: the same upholstery and harness on a folding pan, hung from two
// posts standing floor to ceiling behind it, the pan held level by a hinged strut each side.
function jumpSeat(zone, b) {
  const [x, , z] = LAYOUT.jump.at;
  const o = [x, F + 1.16, z + 0.02];
  const h = { soft: heap(), web: heap(), hard: heap() };
  upholstery(h, o);
  for (const s of [-1, 1]) {
    const px = x + s * 0.285;
    const back = z - 0.4;
    pipe(b.rail, [[px, F, back], [px, F + 1.36, back], [px, F + 1.48, back - 0.012], [px, TOP - 0.02, back - 0.14]], 0.019, 14);
    cast(b.dark, turned(0.03, 0.03, 0.04), place([px, F + 0.39, back + 0.02], PI / 2));
    // The pan's hinge arm and the strut that holds it level.
    rod(b.steel, [px, F + 0.39, back + 0.03], [px, F + 0.39, z + 0.2], 0.013, 5);
    rod(b.steel, [px, F + 0.39, z + 0.15], [px, F + 0.08, back + 0.03], 0.01, 5);
    pad(b.dark, [px, F + 0.05, back + 0.02], SQUARE, [0.03, 0.05, 0.03], 0.008);
  }
  rod(b.rail, [x - 0.285, F + 0.4, z - 0.4], [x + 0.285, F + 0.4, z - 0.4], 0.016, 6);
  rod(b.rail, [x - 0.285, F + 1.0, z - 0.4], [x + 0.285, F + 1.0, z - 0.4], 0.016, 6);
  const fit = fittings();
  painted(zone, h.soft, fit.cushion, 'hn-jump-cushion');
  painted(zone, h.web, fit.web, 'hn-jump-harness');
  painted(zone, h.hard, fit.hard, 'hn-jump-frame');
  hitBox(zone, 'hn-jump-seat', 0.6, 0.9, 0.6, x, F + 0.5, z);
}

// A row of lockers on a rack's face, `w` by `h` with its middle `up` from the floor: each door moulded
// and standing out of the rack where drawLockers draws it, its pull modelled over the drawn one.
const DOOR = 0.012;                                 // how far a locker's door stands out of its rack
function lockers(zone, b, f, up, w, h, ppm, words, name) {
  const wide = (w * ppm - 16) / words.length;
  const at = (i) => (8 + (i + 0.5) * wide - 4) / ppm - w / 2;
  const [dw, dh] = [(wide - 8) / ppm, h - 20 / ppm];
  face(zone, f, 0, up, w, h, (pen, pw, ph) => drawLockers(pen, pw, ph, words), { ppm, glow: 0, name, lift: DOOR, cells: words.map((_, i) => [at(i), 0, dw, dh]) });
  words.forEach((_, i) => pad(b.steel, on(f, at(i), up + dh / 2 - dh * 0.46 - 4 / ppm, DOOR + 0.007), [f.r, f.u, f.n], [0.052, 0.013, 0.008], 0.006));
}

// The equipment racks on the side walls: on the port side the cabin air panel with its repress valve
// and flow indicator over the lockers, the extinguisher on its end; on the starboard side the comms
// panel with the landing radar scope hooded at its forward end, over lockers, and the helmet on top.
function racks(zone, b, own) {
  const top = F + 1.5;
  // The port rack.
  const [px0, px1] = RP.x;
  const [pz0, pz1] = RP.z;
  block(b.rib, [(px0 + px1) / 2, (F + top) / 2, (pz0 + pz1) / 2], SQUARE, [(px1 - px0) / 2, (top - F) / 2, (pz1 - pz0) / 2], ['-u', '-v']);
  face(zone, PORT, 0, 1.2, 1.0, 0.5, drawAir, { ppm: 500, glow: 0.45, name: 'hn-flight-air-panel', lift: 0.009, cells: [[0, 0, 1.0, 0.5]] });
  lockers(zone, b, PORT, 0.5, 1.0, 0.86, 300, ['FOOD', 'MEDICAL', 'LIOH'], 'hn-flight-port-lockers');
  // The repress valve: a hand wheel on a hub, turned by the control; where it is on the air panel.
  const valve = [AIR.valve[0] - 0.5, 1.45 - AIR.valve[1]];
  own.wheel = put(new THREE.Group(), PORT, valve[0], valve[1], 0.004);
  const ring = bin();
  cast(ring, new THREE.TorusGeometry(0.07, 0.009, 12, 48), place([0, 0, 0.035]));
  for (let i = 0; i < 3; i += 1) {
    const t = (i / 3) * TAU;
    rod(ring, [0, 0, 0.035], [Math.cos(t) * 0.07, Math.sin(t) * 0.07, 0.035], 0.006, 10);
  }
  cast(ring, turned(0.018, 0.021, 0.045), place([0, 0, 0.0225], PI / 2));
  mesh(own.wheel, ring, surfaces().steel, 'hn-cabin-air-wheel');
  zone.add(own.wheel);
  hitBox(zone, 'hn-cabin-air', 0.12, 0.2, 0.2, ...on(PORT, valve[0], valve[1], 0.05));
  // The gauges' raised bezels, and the three switches under them, thrown up.
  for (const u of [0.12, 0.3, 0.48]) {
    const g = frame(on(PORT, u - 0.5, 1.25, 0.011), PORT.r, PORT.u);
    cast(b.steel, new THREE.TorusGeometry(0.063, 0.006, 8, 36), new THREE.Matrix4().makeBasis(V3(g.r), V3(g.u), V3(g.n)).setPosition(V3(g.at)));
    bat(b, PORT, u - 0.5, 1.45 - 0.445, 0.009);
  }
  // The flow indicator: a barber pole that runs while the air moves.
  own.flow = canvasTex(64, 128, (pen, w, h) => {
    pen.fillStyle = '#E9E6DC';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1A1A1A';
    for (let i = -4; i < 8; i += 1) {
      pen.beginPath();
      pen.moveTo(0, i * 24);
      pen.lineTo(w, i * 24 + 24);
      pen.lineTo(w, i * 24 + 36);
      pen.lineTo(0, i * 24 + 12);
      pen.fill();
    }
  });
  own.flow.wrapT = THREE.RepeatWrapping;
  const flow = put(new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.1), new THREE.MeshBasicMaterial({ map: own.flow, toneMapped: false })), PORT, AIR.flow[0] - 0.5, 1.45 - AIR.flow[1], 0.0105);
  flow.name = 'hn-flight-air-flow';
  zone.add(flow);
  // The extinguisher, strapped to the rack's aft end.
  const ext = bin();
  const bottle = [[0, 0], [0.048, 0], [0.057, 0.004], [0.06, 0.013], [0.06, 0.365], [0.056, 0.385], [0.046, 0.4], [0.035, 0.41], [0.035, 0.446], [0.031, 0.45], [0, 0.45]];
  cast(ext, new THREE.LatheGeometry(bottle.map(([r, y]) => new THREE.Vector2(r, y)), 32), place([-1.82, F + 0.55, pz0 - 0.07]));
  mesh(zone, ext, OWN.extinguisher, 'hn-flight-extinguisher');
  rod(b.dark, [-1.82, F + 1.0, pz0 - 0.07], [-1.82, F + 1.04, pz0 - 0.1], 0.012, 5);
  for (const y of [F + 0.65, F + 0.88]) block(b.steel, [-1.82, y, pz0 - 0.01], SQUARE, [0.065, 0.012, 0.01]);

  // The starboard rack.
  const [sx0, sx1] = RS.x;
  const [sz0, sz1] = RS.z;
  block(b.rib, [(sx0 + sx1) / 2, (F + top) / 2, (sz0 + sz1) / 2], SQUARE, [(sx1 - sx0) / 2, (top - F) / 2, (sz1 - sz0) / 2], ['+u', '-v']);
  face(zone, STBD, COMMS.at[0], COMMS.at[1], COMMS.w, COMMS.h, drawComms, { ppm: 420, glow: 0.45, name: 'hn-flight-comms-panel', lift: 0.009, cells: [[0, 0, COMMS.w, COMMS.h]] });
  lockers(zone, b, STBD, 0.45, sz1 - sz0 - 0.04, 0.8, 280, ['SPARES', 'CAMERA', 'FILM', 'TOOLS'], 'hn-flight-stbd-lockers');
  COMMS.knobs.forEach((_, i) => {
    const [u, v] = COMMS.knob(i);
    const kf = frame(on(STBD, COMMS.at[0] - COMMS.w / 2 + u, COMMS.at[1] + COMMS.h / 2 - v, 0.009), STBD.r, STBD.u);
    rod(b.dark, kf.at, on(kf, 0, 0, 0.024), 0.02, 8);
    slab(b.white, kf, 0, 0.011, 0.0245, 0.003, 0.012, 0.001);
  });
  for (let i = 0; i < 12; i += 1) bat(b, STBD, COMMS.at[0] - COMMS.w / 2 + 0.089 + i * 0.1, COMMS.at[1] + COMMS.h / 2 - 0.455, 0.009);
  // The landing radar scope, hooded, at the rack's forward end, turned to face the seat.
  const at = [sx0 - 0.04, F + 1.27, sz1 - 0.16];
  const look = unit([HELM.eye[0] - at[0], 0, HELM.eye[2] - at[2]]);
  const sf = frame(at, [look[2], 0, -look[0]], [0, 1, 0]);
  slab(b.dark, sf, 0, 0, -0.1, 0.26, 0.26, 0.2, ['-w']);
  for (const [a, c, w, h] of [[0, 0.12, 0.26, 0.02], [-0.12, 0, 0.02, 0.24], [0.12, 0, 0.02, 0.24]]) slab(b.dark, sf, a, c, 0.04, w, h, 0.08);
  face(zone, sf, 0, -0.01, 0.2, 0.2, drawScope, { ppm: 800, glow: 0.9, name: 'hn-flight-scope' });
  own.sweep = put(new THREE.Group(), sf, 0, -0.01, 0.006);
  const sweep = bin();
  block(sweep, [0, 0.045, 0], SQUARE, [0.002, 0.045, 0.0005]);
  mesh(own.sweep, sweep, basic(LAMPS.green, { fog: false }), 'hn-flight-sweep');
  zone.add(own.sweep);
  hitBox(zone, 'hn-radar', 0.28, 0.28, 0.24, ...on(sf, 0, 0, -0.04));
  // The helmet on the rack's top, aft; its visor gold foil, its neck ring.
  const helmet = [1.82, top + 0.17, sz0 + 0.18];
  lay(b.white, new THREE.SphereGeometry(0.15, 32, 20), helmet);
  lay(b.foil, new THREE.SphereGeometry(0.153, 24, 12, -0.9, 1.8, 0.95, 0.8), helmet);
  cast(b.dark, turned(0.12, 0.12, 0.05), place([helmet[0], top + 0.025, helmet[2]]));
}

// The suit on its hook aft on the +x wall (LAYOUT.hook), empty and hung: a garment on a hanger, never a
// figure. The hook's bracket and the hanger's yoke; the suit slack from it, flat, its shoulders fallen;
// its neck ring open and dark inside; the sleeves limp, their cuff rings empty; the legs folded up at
// the knee and strapped, so nothing of it comes near the floor; the chest unit, and its two hoses
// looped down to the suit loop panel on the wall. Its helmet sits on the starboard rack.
function suit(zone, b) {
  const [hx, hy, hz] = LAYOUT.hook;
  const sx = hx + 0.02;
  const top = hy - 0.08;
  // The hook, its bar, and the hanger's yoke sloping down to the shoulders.
  rod(b.steel, [H, hy + 0.05, hz], [sx, hy + 0.05, hz], 0.015, 6);
  rod(b.steel, [sx, hy + 0.05, hz], [sx, hy - 0.03, hz], 0.012, 5);
  pipe(b.steel, [[sx, top - 0.04, hz - 0.2], [sx, top + 0.02, hz - 0.08], [sx, top + 0.04, hz], [sx, top + 0.02, hz + 0.08], [sx, top - 0.04, hz + 0.2]], 0.011, 5);
  // The torso, open at the neck, flat and pinched in a little at the waist, a crease round it.
  const torso = new THREE.CylinderGeometry(0.19, 0.15, 0.56, 32, 8, true);
  const p = torso.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i);
    const pinch = 1 - 0.08 * Math.exp(-(((y + 0.1) / 0.12) ** 2));
    p.setX(i, p.getX(i) * pinch);
    p.setZ(i, p.getZ(i) * pinch);
  }
  torso.computeVertexNormals();
  cast(b.suit, torso, place([sx, top - 0.3, hz], 0, 0, 0, [0.5, 1, 1]));
  cast(b.white, new THREE.TorusGeometry(0.168, 0.012, 8, 36), place([sx, top - 0.4, hz], PI / 2, 0, 0, [0.52, 1, 1]));
  // The neck ring, and the dark inside of the empty suit under it.
  cast(b.steel, new THREE.TorusGeometry(0.075, 0.015, 10, 32), place([sx, top + 0.005, hz], PI / 2));
  cast(b.dark, new THREE.CircleGeometry(0.17, 32), place([sx, top - 0.03, hz], -PI / 2, 0, 0, [0.5, 1, 1]));
  // The shoulders, fallen; the sleeves hanging limp and in a little, their cuff rings empty.
  for (const s of [-1, 1]) {
    cast(b.suit, new THREE.SphereGeometry(0.075, 20, 14), place([sx, top - 0.065, hz + s * 0.175], 0, 0, 0, [0.6, 0.75, 1]));
    pipe(b.suit, [[sx, top - 0.07, hz + s * 0.205], [sx - 0.015, top - 0.3, hz + s * 0.222], [sx - 0.03, top - 0.34, hz + s * 0.218], [sx - 0.012, top - 0.56, hz + s * 0.2]], 0.047, 8);
    cast(b.suit, new THREE.SphereGeometry(0.05, 18, 12), place([sx - 0.025, top - 0.32, hz + s * 0.22]));
    cast(b.steel, new THREE.CylinderGeometry(0.05, 0.05, 0.035, 24, 1, true), place([sx - 0.012, top - 0.575, hz + s * 0.2]));
    cast(b.dark, new THREE.CircleGeometry(0.046, 24), place([sx - 0.012, top - 0.59, hz + s * 0.2], PI / 2));
    // The leg: the thigh down to the knee, the shin folded up behind it, its ankle ring empty.
    pipe(b.suit, [[sx, top - 0.54, hz + s * 0.085], [sx - 0.02, top - 0.9, hz + s * 0.097]], 0.068, 8);
    cast(b.suit, new THREE.SphereGeometry(0.07, 18, 12), place([sx + 0.005, top - 0.925, hz + s * 0.097]));
    pipe(b.suit, [[sx + 0.03, top - 0.935, hz + s * 0.097], [sx + 0.072, top - 0.63, hz + s * 0.1]], 0.058, 8);
    cast(b.steel, new THREE.CylinderGeometry(0.058, 0.058, 0.035, 24, 1, true), place([sx + 0.074, top - 0.615, hz + s * 0.1], 0, 0, -0.13));
    cast(b.dark, new THREE.CircleGeometry(0.054, 24), place([sx + 0.076, top - 0.598, hz + s * 0.1], -PI / 2, 0, 0));
  }
  // The strap that holds the folded legs up.
  pad(b.dark, [sx + 0.025, top - 0.78, hz], SQUARE, [0.105, 0.022, 0.2], 0.008);
  // The chest unit, and the two hoses from its connectors looped down to the suit loop panel.
  pad(b.white, [sx - 0.098, top - 0.24, hz], SQUARE, [0.022, 0.075, 0.11], 0.01);
  const tips = heap();
  const loop = (dz, colour) => {
    const from = [sx - 0.13, top - 0.33, hz + dz];
    pipe(b.dark, [from, [sx - 0.165, top - 0.56, hz + dz * 1.4], [sx - 0.11, top - 0.74, hz - 0.12], [sx + 0.02, top - 0.7, hz - 0.22], [H - 0.03, top - 0.5, hz - 0.255]], 0.016, 6);
    cast(tips, turned(0.024, 0.024, 0.04), place([sx - 0.125, top - 0.33, hz + dz], 0, 0, PI / 2));
    tint(tips, colour);
  };
  loop(-0.05, '#2F6FD0');
  loop(0.05, '#C2362B');
  painted(zone, tips, fittings().hard, 'hn-flight-suit-hoses');
  face(zone, frame([H - 0.004, top - 0.5, hz - 0.26], [0, 0, 1], [0, 1, 0]), 0, 0, 0.12, 0.17, drawSuitLoop, { ppm: 900, glow: 0.35, name: 'hn-flight-suit-loop' });
}

// The suit loop panel the hoses plug into: its name, the oxygen and water ports, a valve's settings.
function drawSuitLoop(pen, w, h) {
  crackle(pen, w, h, 41);
  label(pen, 'SUIT LOOP', w / 2, h * 0.1, w * 0.86, h * 0.08);
  for (const [y, words, colour] of [[0.36, 'O2', '#2F6FD0'], [0.62, 'H2O', '#C2362B']]) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(w * 0.32, h * y, w * 0.13, 0, TAU);
    pen.fill();
    pen.fillStyle = '#111418';
    pen.beginPath();
    pen.arc(w * 0.32, h * y, w * 0.06, 0, TAU);
    pen.fill();
    label(pen, words, w * 0.72, h * y, w * 0.4, h * 0.07);
  }
  placard(pen, 'PRESS 3.8', w * 0.12, h * 0.82, w * 0.76, h * 0.09, true);
}

// The optical sight hanging from the overhead in front of the seat (frame 26): its mount from the
// light well's aft edge, the barrel and the eyepiece turned down toward the pilot.
function sight(b) {
  const [x, y, z] = LAYOUT.sight;
  const oz = OVER.at[2] - OVER_HALF[1] - SPLAY;
  // The mount: a plate on the flat at the well's aft edge, and two arms down to the barrel's sides.
  pad(b.steel, [x, TOP - 0.012, oz - 0.06], SQUARE, [0.12, 0.012, 0.06], 0.006);
  for (const s of [-1, 1]) pipe(b.steel, [[x + s * 0.08, TOP - 0.02, oz - 0.06], [x + s * 0.08, y + 0.16, z - 0.12], [x + s * 0.075, y + 0.05, z]], 0.014, 6);
  // The drum at its top, the barrel and its collar, the knobs either side, grey as the LM's (26).
  cast(b.rib, turned(0.075, 0.075, 0.05), place([x, y + 0.15, z]));
  cast(b.rib, turned(0.05, 0.055, 0.2), place([x, y + 0.03, z]));
  cast(b.steel, turned(0.062, 0.062, 0.025), place([x, y + 0.06, z]));
  for (const s of [-1, 1]) {
    cast(b.dark, turned(0.02, 0.02, 0.045), place([x + s * 0.07, y + 0.05, z], 0, 0, PI / 2));
    cast(b.steel, turned(0.024, 0.024, 0.012), place([x + s * 0.098, y + 0.05, z], 0, 0, PI / 2));
  }
  // The elbow, and the eyepiece turned down toward the seated pilot with its rubber cup.
  const to = unit([HELM.eye[0] - x, HELM.eye[1] - (y - 0.07), HELM.eye[2] - z]);
  const tip = Math.atan2(to[2], to[1]);
  cast(b.rib, new THREE.SphereGeometry(0.05, 20, 14), place([x, y - 0.07, z]));
  cast(b.steel, turned(0.03, 0.034, 0.08), place(add([x, y - 0.07, z], to.map((v) => v * 0.06)), tip));
  cast(b.dark, turned(0.038, 0.031, 0.03), place(add([x, y - 0.07, z], to.map((v) => v * 0.11)), tip));
}

// The finds: the mission patch on the port lockers, the pencil hung on a string from the hood over
// the panel, the flight plan card tucked into the canopy's surround; and the checklist clipped to
// the face under the shelf (frame 27).
const PATCH = [0.3, 0.78];
function finds(zone, b, own) {
  own.patch = face(zone, PORT, PATCH[0], PATCH[1], 0.11, 0.11, drawPatch, { ppm: 1400, glow: 0, name: 'hn-patch', lift: DOOR + 0.002, how: WOVEN });
  hitBox(zone, 'hn-patch-hit', 0.06, 0.14, 0.14, ...on(PORT, PATCH[0], PATCH[1], 0.03));
  // The pencil: hung from the hood's corner on the pilot's left.
  own.pencil = new THREE.Group();
  own.pencil.position.set(0.5, DECK_TOP + 0.012, LIP.top - 0.035);
  const line = bin();
  rod(line, [0, 0, 0], [0, -0.16, 0], 0.0012, 3);
  mesh(own.pencil, line, surfaces().white, 'hn-pencil-string');
  const lead = bin();
  rod(lead, [0, -0.16, 0], [0, -0.3, 0], 0.0045, 6);
  mesh(own.pencil, lead, OWN.pencil, 'hn-pencil');
  zone.add(own.pencil);
  hitBox(zone, 'hn-pencil-hit', 0.06, 0.2, 0.06, 0.5, DECK_TOP - 0.2, LIP.top - 0.035);
  // The flight plan card, tucked behind the centre pane's surround at its lower corner on the
  // pilot's right; it tips out when taken.
  own.card = new THREE.Group();
  own.card.position.set(-G.canopy.x - 0.02, G.canopy.y[0] - 0.02, H - 0.03);
  own.card.rotation.set(0, PI, -0.12);
  face(own.card, frame([0.05, 0.075, 0], [1, 0, 0], [0, 1, 0]), 0, 0, 0.1, 0.14, drawCard('FLIGHT PLAN HN-7', PLAN_CARD, 21), { ppm: 1500, glow: 0, name: 'hn-flight-plan-card' });
  zone.add(own.card);
  hitBox(zone, 'hn-flight-plan', 0.14, 0.18, 0.06, -G.canopy.x - 0.07, G.canopy.y[0] + 0.05, H - 0.05);
  // The checklist on the face under the shelf, and the clip that holds it.
  const list = frame([(CARD.x[0] + CARD.x[1]) / 2, (CARD.y[0] + CARD.y[1]) / 2, C.z[0] - 0.014], [-1, 0, 0], [0.06, 1, 0]);
  face(zone, list, 0, 0, CARD.x[1] - CARD.x[0], CARD.y[1] - CARD.y[0], drawCard('LANDING CHECKLIST', CHECKLIST, 5), { ppm: 1200, glow: 0, name: 'hn-flight-checklist' });
  slab(b.steel, list, 0, (CARD.y[1] - CARD.y[0]) / 2 + 0.006, 0.006, 0.05, 0.016, 0.008);   // the clip, above the card's title
}

///////////////
// The part
///////////////

export function build({ zones }) {
  const zone = zones.flight;
  const mats = surfaces();
  const heaps = ['floor', 'ceiling', 'padding', 'panel', 'rib', 'trim', 'rail', 'desk', 'seat', 'steel', 'dark', 'white', 'suit', 'foil'];
  const b = Object.fromEntries(heaps.map((name) => [name, bin()]));
  const own = { swing: 0, last: null, liftAt: null, tick: null, lit: false, armed: false };
  // The overhead lamps' lenses and the light well's strips, which dim to red with the lamps in a burn.
  own.glow = basic(LAMPS.white, { fog: false });
  room(b);
  own.panes = canopy(zone, b, own.glow);
  sills(zone, b);
  consoleBody(zone, b);
  Object.assign(own, instruments(zone));
  shelf(zone, b, own);
  own.seat = helmSeat(zone, b);
  jumpSeat(zone, b);
  racks(zone, b, own);
  suit(zone, b);
  sight(b);
  finds(zone, b, own);
  // The light strip round the walls' top, and the three lamps: two overhead, one under the panel's
  // lip that lights the pilot's knees and the floor.
  own.strip = lightStrip(zone, 'flight', RIM - 0.06, 'flight-strip');
  const [over, aft, low] = LAYOUT.lamps.flight;
  own.lamps = [
    lamp(zone, over, LAMPS.white, { power: LIGHTING.over, distance: 6.5, lens: false }),
    lamp(zone, aft, LAMPS.white, { power: LIGHTING.over, distance: 6.5, lens: false }),
    lamp(zone, low, LAMPS.warm, { power: LIGHTING.low, distance: 3.2, lens: false }),
  ];
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 32), own.glow);
  lens.rotation.x = PI / 2;
  lens.position.set(aft[0], aft[1] + 0.07, aft[2]);
  lens.name = 'hn-flight-lens';
  zone.add(lens);
  // Every face drawn with its own backlight, and how bright that is at rest: in a burn the backlight
  // comes up as the lamps go down, so the panel keeps its own colours under the red.
  own.backlit = [];
  zone.traverse((made) => {
    const m = made.material;
    if (made.isMesh && m?.isMeshStandardMaterial && m.emissiveMap) own.backlit.push([m, m.emissiveIntensity]);
  });
  for (const name of heaps) mesh(zone, b[name], mats[name], `hn-flight-${name}`);
  return own;
}

///////////////
// Controls
///////////////

const there = (p) => p * p * (3 - 2 * p);
const bump = (p) => Math.sin(PI * clamp(p));

export const controls = [
  { id: 'helm', part: 'hn-helm-seat', kind: 'seat', act: 'sit', label: 'Helm seat: sit', seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand } },
  {
    id: 'takeoff',
    part: 'hn-takeoff',
    kind: 'lever',
    act: 'depart',
    label: 'Ascent lever: take off',
    seconds: 0.8,
    move: (p, own) => {
      if (own?.lever) own.lever.rotation.x = 0.55 * bump(p);
    },
  },
  {
    id: 'home',
    part: 'hn-home',
    kind: 'switch',
    act: 'home',
    label: 'Return selector: fly home',
    seconds: 0.7,
    move: (p, own) => {
      if (own?.knob) own.knob.rotation.y = -1.2 * there(p);
    },
  },
  { id: 'sessions', part: 'hn-monitor', kind: 'screen', act: 'sessions', label: 'Panel screen: every session', seconds: 0.4 },
  {
    id: 'reply',
    part: 'hn-keypad',
    kind: 'keys',
    act: 'reply',
    label: 'Guidance computer keypad: key in a reply',
    seconds: 1.0,
    move: (p, own) => {
      if (own?.keys) own.keys.position.set(...KEYS.n.map((x) => -x * 0.004 * Math.abs(Math.sin(PI * 5 * p))));
    },
  },
  { id: 'scanner', part: 'hn-radar', kind: 'screen', act: 'scanner', label: 'Landing radar: look outside', seconds: 0.5 },
  {
    id: 'landing-lights',
    part: 'hn-landing-lights',
    kind: 'switch',
    label: 'Landing lights: on or off',
    tip: (own) => `Landing lights: ${own?.lit ? 'on' : 'off'}`,
    seconds: 0.3,
    move: (p, own, state) => {
      if (!own?.landing) return;
      own.lit = !!state?.on;
      const [from, to] = own.lit ? [-0.45, 0.45] : [0.45, -0.45];
      own.landing.rotation.x = from + (to - from) * there(p);
    },
  },
  {
    id: 'abort',
    part: 'hn-abort',
    kind: 'switch',
    label: 'Abort guard: lift it and look',
    seconds: 2.4,
    move: (p, own) => {
      if (!own?.guard) return;
      own.guard.rotation.x = 1.7 * there(clamp(p * 4)) * (1 - there(clamp((p - 0.7) / 0.3)));
      own.armed = p > 0.05 && p < 0.9;
    },
  },
  {
    id: 'cabin-air',
    part: 'hn-cabin-air',
    kind: 'valve',
    label: 'Cabin air: open the repress valve',
    seconds: 1.6,
    move: (p, own) => {
      if (!own?.wheel) return;
      own.wheel.rotation.z = -TAU * there(p);
      own.airing = p < 1;
    },
  },
  { id: 'jump-seat', part: 'hn-jump-seat', kind: 'seat', act: 'sit', label: 'Jump seat: sit', seat: { eye: JUMP.eye, look: JUMP.look, stand: JUMP.stand } },
  {
    id: 'patch',
    part: 'hn-patch-hit',
    kind: 'find',
    label: 'Mission patch: the Heron, HN-7',
    seconds: 1.2,
    move: (p, own) => {
      if (own?.patch) own.patch.rotation.z = 0.25 * Math.sin(TAU * 1.5 * p) * (1 - p);
    },
  },
  {
    id: 'pencil',
    part: 'hn-pencil-hit',
    kind: 'find',
    label: 'A pencil on a string, for the checklist',
    seconds: 2.0,
    move: (p, own) => {
      if (own?.pencil) own.pencil.userData.kick = 0.5 * (1 - p);
    },
  },
  {
    id: 'flight-plan',
    part: 'hn-flight-plan',
    kind: 'find',
    label: 'Flight plan card: climb, pitch over, flip, brake',
    seconds: 1.4,
    move: (p, own) => {
      if (own?.card) own.card.rotation.x = -0.5 * bump(p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const WHITE = new THREE.Color(LAMPS.white);
const NIGHT = new THREE.Color(LAMPS.night);
const EMBER = new THREE.Color('#8A2A22');            // a lens lit by the dim red night lighting

export function idle(t, own, drive = {}) {
  if (!own?.ball) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const s = STATE.now ?? flightState(drive, t);
  const read = readouts(s);
  // The ball, the tapes, fuel, the gear lamps.
  own.ball.rotation.set(read.ball[0], 0, read.ball[1]);
  own.alt.offset.y = read.alt;
  own.rate.offset.y = read.rate;
  own.fuel.scale.y = Math.max(0.001, read.fuel);
  own.gearLamp.color.set(read.gear ? LAMPS.green : '#3A3F45');
  // The guidance computer's display, a few times a second; the clock each second, counting the time
  // aboard on the berth and the mission's time from the moment it lifts.
  if (s.phase === 'docked') own.liftAt = null;
  else if (own.liftAt === null) own.liftAt = t;
  if (Math.floor(t * 4) !== own.tick) {
    own.tick = Math.floor(t * 4);
    redraw(own.display, { prog: read.prog, registers: read.registers, active: read.active });
  }
  redraw(own.clock, Math.floor(own.liftAt === null ? t : t - own.liftAt));
  // The seat swings in its yoke to keep the pilot upright as the ship pitches over.
  own.swing += (read.swing - own.swing) * clamp(dt * 1.5);
  own.seat.rotation.x = own.swing;
  // The radar's sweep, the flow indicator while the valve runs, the pencil on its string.
  own.sweep.rotation.z = -t * 2.2;
  if (own.airing) own.flow.offset.y = (own.flow.offset.y + dt * 1.6) % 1;
  const kick = own.pencil.userData.kick ?? 0;
  own.pencil.rotation.z = (0.05 + kick) * Math.sin(t * 2.6) + s.sway[1] * 4;
  own.pencil.rotation.x = 0.03 * Math.sin(t * 1.9 + 0.7) + s.sway[0] * 4;
  // The landing lights' lamp, and the abort lamp blinking while the guard is up.
  own.landingLamp.color.set(own.lit ? '#FFF2C8' : '#2A2E33');
  STATE.landing = !!own.lit;
  own.abortLamp.color.set(own.armed && Math.floor(t * 3) % 2 === 0 ? '#FF3A2A' : '#3A1C1A');
  // In a burn the overhead lamps go a dim red, the night lighting: their light, their lens and the
  // light well's strips. The low lamp under the panel's lip stays warm and only a little dimmer, so
  // the console and the pilot's knees keep their colours, and every drawn face's backlight comes up
  // as the room goes down. The strip round the walls is deck.js's, red for every deck at once.
  const burn = read.burn;
  for (const light of own.lamps.slice(0, 2)) {
    light.color.copy(WHITE).lerp(NIGHT, burn);
    light.intensity = LIGHTING.over * (1 - LIGHTING.dim * burn);
  }
  own.lamps[2].intensity = LIGHTING.low * (1 - 0.15 * burn);
  own.glow.color.copy(WHITE).lerp(EMBER, burn);
  for (const [material, rest] of own.backlit) material.emissiveIntensity = rest * (1 + LIGHTING.backlit * burn);
}

export function cockpit() {
  return {};
}
