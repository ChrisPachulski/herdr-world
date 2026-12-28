// What every file of the Trident shares: the hull's paint and the inside's materials (white padded
// liner, grey switch panels, black bolted window frames, blue hatch surrounds and handrails, yellow
// grab handles, blue deck carpet, bare aluminium racks), the lamps' colours, and the makers for what
// recurs: a rounded hatch or window frame, a handrail, a placard, a panel of switches and dials, a
// screen that holds its picture between takes, a lamp, an unseen box to point at, and the plain
// shell of a room. Everything is in the hull's coordinates, which are the room's (plan.js).
import { THREE, std, basic, box, sign, text, fitFont } from '../../../storyboard/rig.js';
import { palette, wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// A material that glows, unfogged: lamps, lit switches, screens.
export const lit = (color) => basic(color, { fog: false });

///////////////
// Colours
///////////////

// The hull: gloss white over a darker boot-top, the blue accent of the prong tips and the cheat
// lines, a navy trim band for the name, the orange-red of one window frame (frames 10, 12, 15, 16).
export const ACCENT = '#4C7DFF';
export const PAINT = { hull: '#E4E6E8', plate: '#B9BEC4', dark: '#2B3038', rough: 0.55 };
export const HULL = {
  white: '#E4E6E8',
  belly: '#C9CED4',      // the underside, a shade darker so it reads from below
  boot: '#2A3550',       // the boot-top along the block's lower edge
  navy: '#1F2F5C',       // the name band and the second trim
  blue: ACCENT,          // tips, cheat lines
  orange: '#D8572A',     // one bridge window's frame, the rescue placards
  ink: '#14171C',        // registration letters
  metal: '#8E969E',      // bare metal: bells, struts, the dish's feed
  foil: '#C9962E',       // the gold blanket on the gear legs and the pod's collar
  scorch: '#3B3631',     // exhaust staining behind the engines
};

export const COLOURS = {
  liner: '#E9E8E2',      // white padded wall liner, quilted in the booths
  seam: '#C9C8C0',       // the liner's seams
  panel: '#8C9399',      // grey switch panels and consoles
  panelDark: '#5B6168',
  frame: '#1A1C20',      // black window frames, bolted
  hatch: '#3A6FC4',      // blue hatch surrounds and handrails
  handle: '#F2C230',     // yellow grab handles
  carpet: '#33456A',     // blue deck carpet, with its seat tracks
  track: '#9AA1A8',      // the seat tracks, bare
  rack: '#B7BCC2',       // aluminium racks
  seat: '#4E555E',       // seat cushions, grey
  bag: '#3E7A4A',        // the sleeping bags, green
  wood: '#8A6A48',       // the galley counter's edge
  red: '#C8322A',        // seals, remove-before-flight tags
  dark: '#23272D',
};

// The lamps of the inside and the colours a screen or a lamp chip is drawn in.
export const LAMPS = {
  strip: '#F2F4FF',      // the bay's strip lamps along the ceiling corners
  warm: '#FFD9A0',       // the bunks' reading lamps, the galley
  dim: '#9FC4E8',        // the dome's instrument light
  amber: '#FFB627',
  green: '#6DFFA8',
  blue: '#7CCBFF',
  red: '#FF5A36',
};
export const SCREEN = { glass: '#061019', rule: '#1C3040', caption: '#DCE8F4', dim: '#8FA6B8', blue: '#7CCBFF', amber: '#FFB627', green: '#6DFFA8', red: '#FF8A6A' };

// What the surfaces are made of close to: a photographed set (storyboard/wear/sets) laid over the
// colour each has, under the light handling dirt of a well-kept survey ship, with no chipped paint.
// Nothing here glows by itself: the fill stands in for what the white liner throws back. Every one
// mirrors the room a little, cloth hardly at all, so that all of them are drawn with one shader.
palette('trident', {
  sky: new THREE.Color('#DCE4EC').multiplyScalar(0.1),
  ground: new THREE.Color('#8A919C').multiplyScalar(0.08),
  ahead: new THREE.Color(0),
});
const KEPT = { ship: 'trident', room: 'room', ahead: 0, scale: 1.3, grime: 0.16, chips: 0, relief: 0.06, spread: 0.08, dirt: '#2C2B2A', mirror: 0.03 };
const MADE = {
  padding: { set: 'canvas', setScale: 0.3, setStrength: [0.5, 1.5, 0.7] },                       // the liner's cloth face
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.6, 1.4], mirror: 0.2 },          // painted panels, surrounds, rails
  coated: { set: 'metal', setScale: 0.35, setStrength: [0.9, 1.6, 1.2], mirror: 0.25 },          // the black window frames, dark fittings
  brushed: { set: 'metal', setScale: 0.35, setStrength: [1.5, 2, 1.4], mirror: 0.5 },            // bare aluminium
  carpet: { set: 'carpet', setScale: 0.5, setStrength: [0.9, 1.6, 0.6], grime: 0.28 },
  cloth: { set: 'canvas', setScale: 0.25, setStrength: [0.8, 1.8, 0.8] },
  wood: { set: 'veneer', setScale: 0.8, setStrength: [3, 1, 1.4], mirror: 0.15 },
  seal: { set: 'plastic', setScale: 0.4, setStrength: [0.8, 1.6, 1.2] },
};
// A standard material worn as what it is `made` of. A copy of it is worn the same way.
function worn(material, made) {
  // Kept out of what a copy carries over: it holds the loaded maps themselves.
  Object.defineProperty(material.userData, 'wear', { value: undefined, writable: true, configurable: true, enumerable: false });
  wear(material, { ...KEPT, ...MADE[made] });
  material.clone = () => worn(THREE.MeshStandardMaterial.prototype.clone.call(material), made);
  return material;
}
// Shaded by the normals its parts carry, so an eased edge rolls the light and a tube reads round.
const finished = (colour, made, o) => worn(std(colour, { flat: false, ...o }), made);

// Made once and shared by every file of the inside; one a file changes as it runs (a lamp that
// blinks, a screen that is redrawn) it makes for itself.
let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    liner: finished(COLOURS.liner, 'padding', { rough: 0.9 }),
    seam: finished(COLOURS.seam, 'padding', { rough: 0.9 }),
    panel: finished(COLOURS.panel, 'enamel', { rough: 0.6, metal: 0.2 }),
    panelDark: finished(COLOURS.panelDark, 'enamel', { rough: 0.6, metal: 0.2 }),
    frame: finished(COLOURS.frame, 'coated', { rough: 0.5, metal: 0.4 }),
    hatch: finished(COLOURS.hatch, 'enamel', { rough: 0.5, metal: 0.2 }),
    handle: finished(COLOURS.handle, 'enamel', { rough: 0.45, metal: 0.2 }),
    carpet: finished(COLOURS.carpet, 'carpet', { rough: 0.95 }),
    track: finished(COLOURS.track, 'brushed', { rough: 0.4, metal: 0.65 }),
    rack: finished(COLOURS.rack, 'brushed', { rough: 0.4, metal: 0.6 }),
    seat: finished(COLOURS.seat, 'cloth', { rough: 0.9 }),
    bag: finished(COLOURS.bag, 'cloth', { rough: 0.95 }),
    wood: finished(COLOURS.wood, 'wood', { rough: 0.7 }),
    red: finished(COLOURS.red, 'seal', { rough: 0.6 }),
    dark: finished(COLOURS.dark, 'coated', { rough: 0.6, metal: 0.4 }),
    glass: basic('#A8D0F0', { opacity: 0.12, side: THREE.DoubleSide, fog: false, depthWrite: false }),
    screen: lit(SCREEN.glass),
    lamp: lit(LAMPS.strip),
  };
  return shared;
}

///////////////
// Shapes
///////////////

// A rectangle w by h with its corners rounded to r, centred on the origin, as a THREE.Shape.
export function rounded(w, h, r) {
  const shape = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return shape;
}

// Corners with a normal each, gathered triangle by triangle into one geometry.
const gathered = () => ({ position: [], normal: [], uv: [] });
function facet(into, corners) {
  const [a, b, c] = corners.map(({ p }) => p);
  const [u, v] = [b.map((k, i) => k - a[i]), c.map((k, i) => k - a[i])];
  const turn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (Math.hypot(...turn) < 1e-10) return;
  const out = corners.reduce((sum, { n }) => sum + n[0] * turn[0] + n[1] * turn[1] + n[2] * turn[2], 0) >= 0;
  for (const { p, n } of out ? corners : [corners[0], corners[2], corners[1]]) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(p[0], p[1]);
  }
}
// The skin from one closed ring of corners to the next, point to point.
function skin(into, low, high) {
  for (let i = 0; i < low.length; i += 1) {
    const j = (i + 1) % low.length;
    facet(into, [low[i], low[j], high[j]]);
    facet(into, [low[i], high[j], high[i]]);
  }
}
// The flat inside a closed ring that bulges everywhere, facing n.
function cap(into, ring, n) {
  for (let i = 1; i < ring.length - 1; i += 1) facet(into, [ring[0], ring[i], ring[i + 1]].map(({ p }) => ({ p, n })));
}
const solid = ({ position, normal, uv }) => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

// The outline of rounded() as points in order round it, each with its way out: `fine` faces to a
// corner. One that is all corner, as high as wide, is a true circle.
function outline(w, h, r, fine) {
  const [x, y] = [w / 2, h / 2];
  const round = Math.abs(w - 2 * r) < 1e-6 && Math.abs(h - 2 * r) < 1e-6;
  const points = [];
  [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([sx, sy], corner) => {
    const [a, b] = corner % 2 ? [[0, -sy * r], [-sx * r, 0]] : [[-sx * r, 0], [0, -sy * r]];
    for (let i = 0; i <= fine; i += 1) {
      const t = i / fine;
      const angle = (corner - 1 + t) * (Math.PI / 2);
      const way = round ? [Math.cos(angle), Math.sin(angle)] : (() => {
        const run = [0, 1].map((k) => -a[k] * (1 - t) + b[k] * t);
        const long = Math.hypot(...run);
        return [run[1] / long, -run[0] / long];
      })();
      const at = round ? way.map((v) => v * r) : [0, 1].map((k) => [sx * x, sy * y][k] + a[k] * (1 - t) ** 2 + b[k] * t ** 2);
      points.push({ at, way });
    }
  });
  return points;
}
// The outline moved `out` along its way out and set at height z; its corners face `lean` of the way
// out and `up` of +z.
const ringOf = (points, out, z, lean, up) => points.map(({ at, way }) => ({ p: [at[0] + way[0] * out, at[1] + way[1] * out, z], n: [way[0] * lean, way[1] * lean, up] }));

// A frame round a rounded opening w by h (corner r), `band` wide and `deep` thick, facing +z with
// its back on z = 0: a hatch's surround, a window's bolted frame. The edges of its face are rolled
// over, and those of its back as well where it is thick enough to go through a wall. Returns the mesh.
// `fine` is how many faces turn each corner: the hatches' and ports' wide ones in more.
export function frame(parent, w, h, r, band, deep, material, x = 0, y = 0, z = 0, fine = r > 0.119 ? 8 : 4) {
  const inner = outline(w, h, r, fine);
  const outer = outline(w + band * 2, h + band * 2, r + band, fine);
  const thin = deep <= 0.03;
  const [over, down] = thin ? [Math.min(band * 0.3, deep), deep] : [Math.min(band * 0.3, 0.016), Math.min(deep * 0.45, 0.016)];
  const through = deep > 0.12;
  const rings = [
    ...(through ? [ringOf(inner, over, 0, 0, -1), ringOf(inner, 0, down, -1, 0)] : [ringOf(inner, 0, 0, -1, 0)]),
    ...(thin ? [] : [ringOf(inner, 0, deep - down, -1, 0)]),
    ringOf(inner, over, deep, 0, 1),
    ringOf(outer, -over, deep, 0, 1),
    ...(thin ? [] : [ringOf(outer, 0, deep - down, 1, 0)]),
    ...(through ? [ringOf(outer, 0, down, 1, 0), ringOf(outer, -over, 0, 0, -1)] : [ringOf(outer, 0, 0, 1, 0)]),
  ];
  const into = gathered();
  for (let i = 1; i < rings.length; i += 1) skin(into, rings[i - 1], rings[i]);
  const edge = through ? over : 0;
  skin(into, ringOf(inner, edge, 0, 0, -1), ringOf(outer, -edge, 0, 0, -1));
  const made = new THREE.Mesh(solid(into), material);
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// A flat rounded panel w by h (corner r), `deep` thick, facing +z with its back on z = 0, its edges
// rolled over front and back: a door's leaf by a little, a cushion or a screen's case by more.
export function plate(parent, w, h, r, deep, material, x = 0, y = 0, z = 0) {
  const points = outline(w, h, r, 4);
  const ease = Math.min(deep * 0.45, r * 0.6, w * h > 0.5 ? 0.014 : 0.035);
  const steps = ease > 0.02 ? 3 : 1;
  const turn = (i) => (i / steps) * (Math.PI / 2);
  const rings = [];
  for (let i = 0; i <= steps; i += 1) rings.push(ringOf(points, -ease * (1 - Math.sin(turn(i))), ease * (1 - Math.cos(turn(i))), Math.sin(turn(i)), -Math.cos(turn(i))));
  for (let i = 0; i <= steps; i += 1) rings.push(ringOf(points, -ease * (1 - Math.cos(turn(i))), deep - ease * (1 - Math.sin(turn(i))), Math.cos(turn(i)), Math.sin(turn(i))));
  const into = gathered();
  for (let i = 1; i < rings.length; i += 1) skin(into, rings[i - 1], rings[i]);
  cap(into, rings[0], [0, 0, -1]);
  cap(into, rings.at(-1), [0, 0, 1]);
  const made = new THREE.Mesh(solid(into), material);
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// A square bar `thick` across and `long` along z, centred: its long edges rolled over, and the edges
// of its ends too on one thick enough for them to be seen.
function easedBar(thick, long) {
  const half = thick / 2;
  const ease = Math.min(thick * 0.28, 0.014);
  const section = [[1, 0], [0, 1], [-1, 0], [0, -1]].flatMap(([nx, ny]) => [-1, 1].map((s) => ({
    at: [nx * half - ny * s * (half - ease), ny * half + nx * s * (half - ease)], way: [nx, ny],
  })));
  const into = gathered();
  const end = thick >= 0.03 && long > ease * 4 ? ease : 0;
  const ring = (z) => ringOf(section, 0, z, 1, 0);
  const shut = (s) => ringOf(section, 0, s * (long / 2), 0, s).map(({ p, n }) => ({ p: [p[0] * (1 - end / half), p[1] * (1 - end / half), p[2]], n }));
  skin(into, ring(end - long / 2), ring(long / 2 - end));
  for (const s of [-1, 1]) {
    const face = shut(s);
    if (end) skin(into, ring(s * (long / 2 - end)), face);
    cap(into, face, [0, 0, s]);
  }
  return solid(into);
}

// A thin bar from a to b, `thick` square: a frame member, a strut.
export function bar(parent, a, b, thick, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const made = new THREE.Mesh(easedBar(thick, from.distanceTo(to)), material);
  made.position.copy(from).lerp(to, 0.5);
  made.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  parent.add(made);
  return made;
}

// A round tube along the points, radius r: a handrail, a ladder rail, a pipe. It is bent round at
// each sharp turn, not cut and butted. Returns the meshes, one to a run, parted at the bends.
export function rail(parent, points, r, material) {
  const sides = r < 0.008 ? 6 : r < 0.012 ? 8 : 12;
  const at = points.map((p) => new THREE.Vector3(...p));
  const ways = at.slice(1).map((p, i) => p.clone().sub(at[i]).normalize());
  // The stops of each run: where along it, and which way the tube goes there.
  const runs = ways.map(() => []);
  runs[0].push({ p: at[0], way: ways[0] });
  for (let i = 1; i < ways.length; i += 1) {
    const [before, after] = [ways[i - 1], ways[i]];
    const way = before.clone().add(after).normalize();
    if (before.dot(after) > 0.93 || way.lengthSq() < 0.5) {
      const joint = { p: at[i], way: way.lengthSq() < 0.5 ? before : way };
      runs[i - 1].push(joint);
      runs[i].push(joint);
      continue;
    }
    const back = Math.min(r * 2.5, at[i].distanceTo(at[i - 1]) * 0.4, at[i].distanceTo(at[i + 1]) * 0.4);
    const [from, to] = [at[i].clone().addScaledVector(before, -back), at[i].clone().addScaledVector(after, back)];
    const middle = { p: from.clone().add(to).multiplyScalar(0.25).addScaledVector(at[i], 0.5), way };
    runs[i - 1].push({ p: from, way: before }, middle);
    runs[i].push(middle, { p: to, way: after });
  }
  runs.at(-1).push({ p: at.at(-1), way: ways.at(-1) });
  let side = new THREE.Vector3(...(Math.abs(ways[0].y) > 0.9 ? [1, 0, 0] : [0, 1, 0])).cross(ways[0]).normalize();
  return runs.map((run, k) => {
    const middle = at[k].clone().lerp(at[k + 1], 0.5);
    const rings = run.map(({ p, way }) => {
      side = side.clone().addScaledVector(way, -side.dot(way)).normalize();
      const up = way.clone().cross(side);
      return Array.from({ length: sides }, (_, i) => {
        const n = side.clone().multiplyScalar(Math.cos((i / sides) * TAU)).addScaledVector(up, Math.sin((i / sides) * TAU));
        return { p: p.clone().sub(middle).addScaledVector(n, r).toArray(), n: n.toArray() };
      });
    });
    const into = gathered();
    for (let i = 1; i < rings.length; i += 1) skin(into, rings[i - 1], rings[i]);
    if (k === 0) cap(into, rings[0], ways[0].clone().negate().toArray());
    if (k === runs.length - 1) cap(into, rings.at(-1), ways.at(-1).toArray());
    const piece = new THREE.Mesh(solid(into), material);
    piece.position.copy(middle);
    parent.add(piece);
    return piece;
  });
}

// A flat four-cornered pane through the given points.
export function pane(parent, corners, material) {
  const [a, b, c, d] = corners;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

// Turn a mesh to face along `normal` with its own up toward `up`, so a screen or a placard reads
// upright to the eye (a turn from +z alone leaves its roll free).
export function orient(mesh, normal, up = [0, 1, 0]) {
  const z = new THREE.Vector3(...normal).normalize();
  const x = new THREE.Vector3(...up).cross(z).normalize();
  const y = z.clone().cross(x);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return mesh;
}

///////////////
// Drawn panels
///////////////

// A placard: words on a plate of `ground`, in `ink`, fitted to its width.
export function placard(parent, words, w, h, { ground = '#F2F2EC', ink = '#14171C', x = 0, y = 0, z = 0, rx = 0, ry = 0, ppm = 500 } = {}) {
  return sign(parent, w, h, (pen, pw, ph) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, pw, ph);
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(2, ph * 0.06);
    pen.strokeRect(ph * 0.08, ph * 0.08, pw - ph * 0.16, ph * 0.84);
    const size = fitFont(pen, words, pw * 0.86, ph * 0.56, FACE, 700, 1);
    text(pen, words, pw / 2, ph * 0.56, { font: `700 ${size}px ${FACE}`, color: ink, align: 'center', base: 'middle', track: '1px' });
  }, { x, y, z, rx, ry, ppm, fog: false });
}

// A grey panel of toggle switches, breakers, round dials and a strip of labels, laid out by `seed`
// so no two panels match: the LM's and the aft flight deck's switch panels (frames 24, 25, 28).
export function switches(pen, w, h, { seed = 1, title = '', ground = '#7E858C' } = {}) {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A5056';
  pen.lineWidth = Math.max(1, h * 0.008);
  const rows = Math.max(2, Math.round(h / (w / 6)));
  const cols = 6;
  const cw = w / cols;
  const rh = h / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = hash(seed * 97 + r * 13 + c);
      const cx = c * cw + cw / 2;
      const cy = r * rh + rh / 2;
      pen.strokeRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      // Each plate stands a little proud: light along its upper edges, shade along its lower ones.
      const lip = Math.max(1, Math.round(Math.min(cw, rh) * 0.035));
      const [px, py, pw, ph] = [c * cw + 3, r * rh + 3, cw - 6, rh - 6];
      pen.fillStyle = 'rgba(255, 255, 255, 0.28)';
      pen.fillRect(px, py, pw, lip);
      pen.fillRect(px, py, lip, ph);
      pen.fillStyle = 'rgba(0, 0, 0, 0.3)';
      pen.fillRect(px, py + ph - lip, pw, lip);
      pen.fillRect(px + pw - lip, py, lip, ph);
      if (k < 0.3) {
        // A round dial with its needle.
        const dr = Math.min(cw, rh) * 0.32;
        pen.fillStyle = '#4A5056';
        pen.beginPath();
        pen.arc(cx, cy, dr * 1.14, 0, TAU);
        pen.fill();
        pen.fillStyle = '#101214';
        pen.beginPath();
        pen.arc(cx, cy, dr, 0, TAU);
        pen.fill();
        pen.strokeStyle = '#D8D8D0';
        pen.beginPath();
        pen.moveTo(cx, cy);
        pen.lineTo(cx + Math.cos(k * 20) * dr * 0.8, cy + Math.sin(k * 20) * dr * 0.8);
        pen.stroke();
        pen.strokeStyle = '#4A5056';
      } else if (k < 0.75) {
        // A row of toggles, each a dark base and a bright bat.
        for (let i = 0; i < 3; i += 1) {
          const tx = c * cw + cw * (0.22 + i * 0.28);
          pen.fillStyle = '#2A2E33';
          pen.fillRect(tx - cw * 0.06, cy - rh * 0.08, cw * 0.12, rh * 0.16);
          pen.fillStyle = '#E4E4DC';
          pen.fillRect(tx - cw * 0.025, cy - rh * (hash(seed + r + c + i) > 0.5 ? 0.3 : -0.06), cw * 0.05, rh * 0.24);
        }
      } else {
        // A pair of circuit breakers.
        for (let i = 0; i < 2; i += 1) {
          pen.fillStyle = '#1C1F22';
          pen.beginPath();
          pen.arc(c * cw + cw * (0.33 + i * 0.34), cy, Math.min(cw, rh) * 0.12, 0, TAU);
          pen.fill();
        }
      }
      pen.fillStyle = '#E8E8E0';
      pen.fillRect(c * cw + cw * 0.15, r * rh + rh * 0.82, cw * 0.7, rh * 0.06);
    }
  }
  if (title) text(pen, title, w * 0.03, h * 0.06, { font: `700 ${Math.round(Math.min(h * 0.08, w * 0.05))}px ${FACE}`, color: '#F2F2EC', base: 'top', track: '1px' });
}

///////////////
// Screens and lamps
///////////////

// A screen that shows a picture of the ship's camera (userData.outside 'screen'), taken afresh only
// `rate` times a second: a twin just in front of it, not flagged, holds the last picture between.
// Every picture draws the whole hangar again, so a screen taken every frame halves the frame rate.
export function twinScreen(screen) {
  const twin = new THREE.Mesh(screen.geometry, screen.material);
  twin.position.copy(screen.position);
  twin.quaternion.copy(screen.quaternion);
  twin.translateZ(0.0015);
  twin.name = `${screen.name}-held`;
  screen.parent.add(twin);
  return twin;
}
export function holdScreen(screen, twin, t, rate = 10, phase = 0) {
  if (!screen || !twin) return;
  if (twin.material !== screen.material) twin.material = screen.material;
  const tick = Math.floor(t * rate + phase);
  screen.visible = tick !== screen.userData.tick;
  screen.userData.tick = tick;
}

// A point light let into the ceiling, or standing where it is put, with its lens.
export function lamp(zone, at, colour, { power = 6, distance = 7, decay = 1.6, lens = true } = {}) {
  const light = new THREE.PointLight(colour, power, distance, decay);
  light.position.set(...at);
  zone.add(light);
  if (lens) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), lit(colour));
    disc.rotation.x = Math.PI / 2;
    disc.position.set(at[0], at[1] + 0.07, at[2]);
    zone.add(disc);
    // Its bezel, a rolled ring round the lens.
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.009, 5, 24), surfaces().rack);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.copy(disc.position);
    zone.add(bezel);
  }
  return light;
}

// An unseen box round a control, so it is easy to point at.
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
// A room's shell
///////////////

// The plain shell of a box room from x0 to x1, z0 to z1, floor to ceiling: its floor, ceiling and
// four walls facing in, each wall left open where a gap says ({ side: 'x0' | 'x1' | 'z0' | 'z1',
// at, half, high }, `at` along the wall). The walls are thin boxes on the lines given. A floor or a
// ceiling given as null is left out, for a room with a hatch through it. Returns the meshes.
export function shell(parent, { x: [x0, x1], z: [z0, z1], y: [floor, ceiling] }, mats, gaps = []) {
  const made = [];
  const [lo, hi] = [Math.min(z0, z1), Math.max(z0, z1)];
  if (mats.floor !== null) made.push(box(parent, x1 - x0, 0.04, hi - lo, mats.floor, (x0 + x1) / 2, floor - 0.02, (lo + hi) / 2, false));
  if (mats.ceiling !== null) made.push(box(parent, x1 - x0, 0.04, hi - lo, mats.ceiling ?? mats.wall, (x0 + x1) / 2, ceiling + 0.02, (lo + hi) / 2, false));
  const tall = ceiling - floor;
  const walls = [
    { side: 'x0', at: x0, from: lo, to: hi, along: 'z' },
    { side: 'x1', at: x1, from: lo, to: hi, along: 'z' },
    { side: 'z0', at: z0, from: x0, to: x1, along: 'x' },
    { side: 'z1', at: z1, from: x0, to: x1, along: 'x' },
  ];
  for (const wall of walls) {
    const cuts = gaps.filter((gap) => gap.side === wall.side).sort((a, b) => a.at - b.at);
    let start = wall.from;
    const piece = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const mid = (a + b) / 2;
      const [w, d] = wall.along === 'z' ? [0.04, b - a] : [b - a, 0.04];
      const [x, z] = wall.along === 'z' ? [wall.at, mid] : [mid, wall.at];
      made.push(box(parent, w, y1 - y0, d, mats.wall, x, (y0 + y1) / 2, z, false));
    };
    for (const gap of cuts) {
      piece(start, gap.at - gap.half, floor, ceiling);
      piece(gap.at - gap.half, gap.at + gap.half, floor + (gap.high ?? tall), ceiling);
      start = gap.at + gap.half;
    }
    piece(start, wall.to, floor, ceiling);
  }
  return made;
}
