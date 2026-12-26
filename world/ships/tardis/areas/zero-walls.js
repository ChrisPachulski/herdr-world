// The bedroom's wall (zero.js), bay by bay between its growths of coral: a dado of carved walnut, plaster
// with its strapwork modelled on it, lamps turned and glazed in the round, a frieze of Gallifreyan script in
// gilt on night blue under a bracketed cornice; and what a long life has hung there: a tapestry, a niche of
// keepsakes, pictures in carved frames and a great brass astrolabe that turns with the hours.
// All of it is lit by one drawing of the light on the wall, unrolled (drawWallLight): each piece reads the
// light where it stands and is shaded by how it turns to it (onWall).
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { LOW } from './glowing.js';
import { gallifreyan } from '../kit.js';
import { LEVEL, ZERO } from '../plan.js';
import { stock } from '../books.js';
import { cast } from './halls/shapes.js';
import { frame as carved } from './closets/art-frames.js';
import { TAU, hash, sheet, turned, bead, block, bar, crew, fringe } from '../props/bedroom-kit.js';

const [CX, CZ] = ZERO.at;
const R = ZERO.r;
export const WALL = 4.0;                            // the wall's height, where the dome starts
const DEG = Math.PI / 180;
export const at = (a, r, y) => [CX + r * Math.sin(a), y, CZ + r * Math.cos(a)];
const wrap = (a) => ((a % TAU) + TAU) % TAU;

///////////////
// Near and far
///////////////

// What is small and many here is made twice: as it is close to, and in a lighter cast with fewer sides that is
// drawn in its place from across the room (recast), a sixth of the wall at a time.
export const making = { lite: false };
export const pick = (low, lite, fine) => (LOW ? low : making.lite ? lite : fine);
const SIXTH = TAU / 6;
function sixths(room) {
  const whole = crew(room);
  const sets = Array.from({ length: 6 }, (_, k) => ({ at: [-0.3, 0, 0.3].map((d) => [CX + R * Math.sin(k * SIXTH + d), CZ + R * Math.cos(k * SIXTH + d)]), near: 3.4, casts: (LOW ? [0] : [0, 1]).map(() => { const g = new THREE.Group(); room.add(g); return g; }) }));
  const crews = sets.map(({ casts }) => casts.map((g) => crew(g)));
  const c = new THREE.Vector3();
  return {
    sets,
    lay(material, geometry, matrix, tint = null) {
      geometry.computeBoundingSphere();
      if (geometry.boundingSphere.radius > 3.2) { if (!making.lite) whole.lay(material, geometry, matrix, tint); return; }
      c.copy(geometry.boundingSphere.center).applyMatrix4(matrix);
      crews[Math.round(wrap(Math.atan2(c.x - CX, c.z - CZ)) / SIXTH) % 6][making.lite ? 1 : 0].lay(material, geometry, matrix, tint);
    },
    done() { whole.done(); for (const pair of crews) for (const one of pair) one.done(); recast(sets, null); },
  };
}
// Which cast of each is drawn, by how far the feet are from it.
export function recast(sets, feet) {
  for (const one of sets) {
    if (one.casts.length < 2) continue;
    const d = feet ? Math.min(...one.at.map(([x, z]) => Math.hypot(feet.x - x, feet.z - z))) : 0;
    one.far = d > one.near - (one.far ? 0.35 : 0);
    one.casts[0].visible = !one.far;
    one.casts[1].visible = one.far;
  }
}

///////////////
// Shapes
///////////////

// A section swept along a path. The section is [[along e, along f], ...] with e rising; each of the path's
// frames is { p, e, f, s }: a point, the two ways the section is measured, and how far along it is; "en" the
// way its faces look across e where that is not e (a mitre). Edges sharper than "crease" stay sharp.
export function strips(section, frames, crease = 0.6) {
  const [position, normal, uv, index] = [[], [], [], []];
  const flat = section.slice(1).map(([g1, f1], k) => { const [g0, f0] = section[k]; const l = Math.hypot(g1 - g0, f1 - f0) || 1e-6; return [-(f1 - f0) / l, (g1 - g0) / l, l]; });
  const soft = (a, b) => { if (!b || a[0] * b[0] + a[1] * b[1] < Math.cos(crease)) return a; const n = [a[0] + b[0], a[1] + b[1]]; const l = Math.hypot(...n); return [n[0] / l, n[1] / l]; };
  let run = 0;
  flat.forEach((face, k) => {
    const ends = [soft(face, flat[k - 1]), soft(face, flat[k + 1])];
    const base = position.length / 3;
    for (const { p, e, f, s, en = e } of frames) for (const j of [0, 1]) {
      const [g, d] = section[k + j];
      const n = [0, 1, 2].map((c) => ends[j][0] * en[c] + ends[j][1] * f[c]);
      const l = Math.hypot(...n) || 1;
      position.push(...[0, 1, 2].map((c) => p[c] + e[c] * g + f[c] * d));
      normal.push(...n.map((v) => v / l));
      uv.push(run + j * face[2], s);
    }
    run += face[2];
    const at3 = (i) => position.slice((base + i) * 3, (base + i) * 3 + 3);
    const [a, b, c] = [at3(0), at3(1), at3(2)];
    const [u, v] = [[0, 1, 2].map((q) => b[q] - a[q]), [0, 1, 2].map((q) => c[q] - a[q])];
    const over = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const same = over[0] * normal[base * 3] + over[1] * normal[base * 3 + 1] + over[2] * normal[base * 3 + 2] > 0;
    for (let i = 0; i < frames.length - 1; i += 1) {
      const q = base + i * 2;
      if (same) index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      else index.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// Round the wall from bearing a0 to a1: the section is [height, out from the wall].
const course = (section, a0, a1, step = 0.04) => {
  const n = Math.max(1, Math.ceil((a1 - a0) / (LOW ? step * 2 : step)));
  return strips(section, Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return { p: at(a, R, LEVEL), e: [0, 1, 0], f: [-Math.sin(a), 0, -Math.cos(a)], s: a * R }; }));
};
// A ring about the origin facing +z: the section is [out from its middle, proud].
export const ringOf = (section, sides, from = 0, arc = TAU) => {
  const wide = section.at(-1)[0];
  return strips(section, Array.from({ length: sides + 1 }, (_, i) => { const a = from + (arc * i) / sides; return { p: [0, 0, 0], e: [Math.cos(a), Math.sin(a), 0], f: [0, 0, 1], s: (a - from) * wide }; }));
};
// A mitred border round an oblong w by h: the section is [out past its edge, proud].
export const border = (w, h, section) => {
  const out = [];
  for (const [sx, sy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const ends = sx ? [[sx, -1], [sx, 1]] : [[-1, sy], [1, sy]];
    out.push(strips(section, ends.map(([x, y], i) => ({ p: [(x * w) / 2, (y * h) / 2, 0], e: [x, y, 0], en: [sx, sy, 0], f: [0, 0, 1], s: i * (sx ? h : w) }))));
  }
  return out;
};
// A flat face w by h at "proud", its texture coordinates in metres, its grain upright.
export const plain = (w, h, proud = 0) => { const g = new THREE.PlaneGeometry(w, h).translate(0, 0, proud); const p = g.attributes.position; for (let i = 0; i < p.count; i += 1) g.attributes.uv.setXY(i, p.getX(i), p.getY(i)); return g; };

// Where a flat piece hangs on the wall: x to the right as the room sees it, z out into the room.
const hang = (a, y, out = 0) => new THREE.Matrix4().makeRotationY(a + Math.PI).setPosition(...at(a, R - out, LEVEL + y));
const shift = (m, x, y, z, turn = 0) => m.clone().multiply(new THREE.Matrix4().makeRotationZ(turn).setPosition(x, y, z));

// A flat piece bent to the wall about the bearing "a", its middle "y" high.
function onto(geometry, a, y) {
  const [p, n] = [geometry.attributes.position, geometry.attributes.normal];
  for (let i = 0; i < p.count; i += 1) {
    const b = a - p.getX(i) / R;
    const [s, c] = [Math.sin(b), Math.cos(b)];
    const [r, nx, ny, nz] = [R - p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)];
    p.setXYZ(i, CX + s * r, LEVEL + y + p.getY(i), CZ + c * r);
    n.setXYZ(i, -c * nx - s * nz, ny, s * nx - c * nz);
  }
  return geometry;
}

// What is modelled in the wall's own plaster: its texture in metres, and the light where it stands.
function stuccoed(parent, material) {
  const pieces = [];
  return {
    put(geometry) {
      const p = geometry.attributes.position;
      const [uv, once] = [[], []];
      let first = null;
      for (let i = 0; i < p.count; i += 1) {
        let a = Math.atan2(p.getX(i) - CX, p.getZ(i) - CZ);
        first ??= a;
        a += TAU * Math.round((first - a) / TAU);
        uv.push(-a * R, p.getY(i) - LEVEL);
        once.push(a / TAU, (p.getY(i) - LEVEL) / WALL);
      }
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(once, 2));
      pieces.push(geometry);
    },
    done() {
      const out = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['uv1', 2]]) {
        const all = new Float32Array(pieces.reduce((n, g) => n + g.attributes[name].array.length, 0));
        let at0 = 0;
        for (const g of pieces) { all.set(g.attributes[name].array, at0); at0 += g.attributes[name].array.length; }
        out.setAttribute(name, new THREE.BufferAttribute(all, size));
      }
      const index = [];
      let base = 0;
      for (const g of pieces) { for (const v of g.index.array) index.push(v + base); base += g.attributes.position.count; }
      out.setIndex(index);
      const mesh = new THREE.Mesh(out, material);
      parent.add(mesh);
      return mesh;
    },
  };
}

///////////////
// Where everything hangs
///////////////

// Bearings in degrees from the door, rising round by the tea table, the bookcase, the window and the bed.
const CORALS = [60, 90, 210, 270, 300];
const TAPESTRY = { a: 41, y: 2.02, w: 1.24, h: 1.72 };
export const NICHE = { a: 75 * DEG, y0: 1.14, y1: 2.56, half: 0.52, deep: 0.27 };
const DIAL = { a: 285, y: 2.06, r: 0.56 };
// [bearing, middle's height, wide, high, frame, what it shows, its plate].
const HUNG = [
  [319, 2.06, 1.62, 1.06, 'grand', 'wept', 'WOMAN WEPT   the sea, the night it froze'],
  [101.5, 1.98, 0.66, 0.88, 'leaf', 'towers', 'DARILLIUM   the towers, singing'],
  [200.6, 2.1, 0.64, 0.86, 'dark', 'chart', 'KASTERBOROUS   from memory'],
  [127.5, 2.98, 0.6, 0.44, 'plain', 'apple', 'APPLE GRASS   New Earth'],
  [149.5, 2.94, 0.5, 0.38, 'ebony', 'ship', 'THE FANCY   becalmed'],
  [232.5, 2.42, 0.42, 0.42, 'round', 'cat', 'A CAT   not to be trusted'],
];
// The lamps: [bearing, height, half width, kind]. Kinds: 0 gadrooned, 1 bossed, 2 small and plain.
export const LAMPS = [
  [27.6, 2.86, 0.19, 0], [28.1, 2.3, 0.11, 2], [27.4, 1.55, 0.24, 1], [54.2, 2.92, 0.13, 2], [53.8, 2.2, 0.23, 0], [54, 1.48, 0.12, 2], [41, 3.17, 0.13, 2],
  [65.2, 1.62, 0.15, 1], [65.4, 2.36, 0.19, 0], [84.7, 1.42, 0.11, 2], [84.6, 2.06, 0.21, 1], [68.4, 3.05, 0.2, 1], [75, 3.02, 0.12, 2], [81.6, 3.05, 0.22, 0],
  [94.8, 2.95, 0.21, 0], [102.4, 2.98, 0.15, 1], [109.2, 2.72, 0.21, 1], [94.6, 1.46, 0.14, 2], [109, 1.6, 0.13, 2],
  [118, 2.96, 0.26, 0], [138.4, 2.98, 0.27, 1], [160.4, 2.98, 0.2, 0], [162.4, 1.42, 0.12, 2], [161.6, 2.1, 0.22, 1],
  [171.5, 3.2, 0.13, 2], [180, 3.27, 0.1, 2], [188.5, 3.2, 0.13, 2], [195.2, 2.9, 0.18, 1], [204.6, 2.98, 0.2, 0], [201, 1.36, 0.13, 2],
  [217.2, 1.86, 0.23, 1], [218.6, 2.9, 0.22, 0], [226.4, 3.04, 0.15, 2], [224.8, 1.42, 0.13, 2], [238.6, 2.98, 0.22, 0], [240.6, 1.9, 0.2, 1], [250, 3.05, 0.17, 1], [259.6, 2.96, 0.23, 0], [263.4, 1.9, 0.16, 2],
  [275.2, 2.92, 0.2, 0], [275.6, 1.42, 0.15, 2], [285, 3.12, 0.13, 2], [294.6, 2.9, 0.16, 1], [294.4, 1.36, 0.2, 0],
  [305.2, 2.96, 0.2, 1], [304.8, 1.5, 0.12, 2], [313.4, 3.16, 0.13, 2], [324.8, 3.16, 0.13, 2], [332.8, 2.94, 0.21, 0], [333, 2.14, 0.12, 2], [332.4, 1.5, 0.21, 1],
].map(([a, y, s, k]) => [a * DEG, y, s, k]);
// Night lights let into the dado, by the panel they stand in.
const PER = 6 * DEG;
const NIGHTS = [6, 12, 16, 28, 33, 47, 52].map((n) => [(n + 0.5) * PER, 0.49, 0.1, 2]);
const ALL = [...LAMPS, ...NIGHTS];

///////////////
// Light laid on the wall
///////////////

export function blot(pen, x, y, rx, ry, ink, a, hold = 0) {
  pen.save();
  pen.translate(x, y);
  pen.scale(rx, ry);
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, 'rgba(' + ink + ',' + a + ')');
  if (hold) light.addColorStop(hold, 'rgba(' + ink + ',' + a * 0.92 + ')');
  light.addColorStop(hold + (1 - hold) * 0.4, 'rgba(' + ink + ',' + a * 0.42 + ')');
  light.addColorStop(hold + (1 - hold) * 0.72, 'rgba(' + ink + ',' + a * 0.1 + ')');
  light.addColorStop(1, 'rgba(' + ink + ',0)');
  pen.fillStyle = light;
  pen.fillRect(-1, -1, 2, 2);
  pen.restore();
}

// What the lamps throw on the wall, unrolled: a pool close round each, as wide as it is large, falling a
// little; the bed's lamp, the tea table's and the desk's; the picture's own lamp and the niche's; shade
// under the cornice and the rail, behind the coral and what stands against the wall.
export function drawWallLight(lamps) {
  return (pen, w, h) => {
    const [px, py] = [w / (TAU * R), h / WALL];
    const lay = (a, y, rx, ry, ink, k, hold) => { for (const d of [-w, 0, w]) blot(pen, (wrap(a) / TAU) * w + d, (1 - y / WALL) * h, rx * px, ry * py, ink, k, hold); };
    pen.fillStyle = 'rgb(70,47,31)';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k += 1) lay(hash(k * 3.7) * TAU, hash(k * 5.9) * WALL, 1.0 + 1.2 * hash(k * 2.3), 0.8 + 0.8 * hash(k * 7.1), k % 2 ? '58,38,24' : '98,68,44', 0.22);
    const shade = pen.createLinearGradient(0, 0, 0, h);
    for (const [t, k] of [[0, 0.1], [0.06, 0.1], [0.075, 0.4], [0.12, 0.2], [0.24, 0], [0.72, 0], [0.765, 0.1], [0.775, 0.3], [0.8, 0.1], [0.9, 0.06], [0.965, 0.2], [1, 0.6]]) shade.addColorStop(t, 'rgba(20,9,4,' + k + ')');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    for (const c of CORALS) lay(c * DEG, 1.9, 0.55, 3.0, '18,8,4', 0.55, 0.1);
    for (const s of [-1, 1]) lay(s * 21.5 * DEG, 1.7, 0.6, 3.0, '18,8,4', 0.5, 0.1);
    lay(253 * DEG, 1.0, 2.2, 1.9, '18,8,4', 0.42);
    pen.globalCompositeOperation = 'lighter';
    ALL.forEach(([a, y, s], k) => {
      const far = 0.42 + s * 2.6;
      const dim = (y < 0.9 ? 0.55 : 0.9 + 0.25 * hash(k * 3.1)) * (0.62 + 1.5 * s);
      lay(a, y - 0.05, far, far, '172,110,60', dim * 0.62, (s * 1.25) / far);
      lay(a, y - s * 1.6, far * 0.55, far * 0.8, '150,90,42', dim * 0.36);
    });
    lay(lamps.bed[0], lamps.bed[1], 1.35, 1.2, '176,114,58', 0.34);
    lay(lamps.tea[0], lamps.tea[1], 0.85, 1.0, '176,120,72', 0.5);
    lay(lamps.desk[0], lamps.desk[1], 0.55, 0.5, '190,112,50', 0.5);
    for (let k = 0; k < 46; k += 1) lay((k + 0.4 * hash(k * 3)) * 8 * DEG, 0.5, 0.62, 0.5, '140,96,60', 0.3 + 0.3 * hash(k * 5));
    // Behind the cornice, and what falls on the frieze.
    for (let k = 0; k < 24; k += 1) lay((k + 0.5) * 15 * DEG, 3.78, 1.0, 0.36, '150,102,62', 0.42);
    // Over the great picture its lamp, and in the head of the niche.
    lay(319 * DEG, 2.42, 1.0, 0.72, '226,168,106', 0.75, 0.2);
    lay(319 * DEG, 2.0, 1.1, 0.8, '190,130,78', 0.42);
    lay(NICHE.a, 2.36, 0.6, 0.5, '255,196,120', 0.95, 0.25);
    lay(NICHE.a, 1.8, 0.7, 0.95, '230,158,90', 0.62, 0.3);
    lay(41 * DEG, 2.5, 0.9, 0.8, '150,100,60', 0.4);
    lay(285 * DEG, 2.1, 0.8, 0.8, '150,100,60', 0.36);
    // The door, lit by its own fanlights and by the lamps either side of it.
    lay(0, 2.5, 1.5, 1.1, '196,134,80', 0.62, 0.15);
    lay(0, 1.4, 1.6, 1.4, '170,112,64', 0.55, 0.2);
    pen.globalCompositeOperation = 'source-over';
    // Close under each lamp's rim, the desk's dark knees, and either side of the bookcase.
    for (const [a, y, s] of LAMPS) lay(a, y - s * 0.12, s * 1.62, s * 1.66, '20,8,3', 0.55, 0.78);
    lay(Math.PI, 0.32, 1.62, 0.5, '12,5,2', 0.9, 0.5);
    for (const a of [1.95, 2.75]) lay(a, 1.1, 0.24, 1.8, '12,5,2', 0.7, 0.1);
    const foot = pen.createLinearGradient(0, h * 0.985, 0, h);
    foot.addColorStop(0, 'rgba(12,5,2,0)');
    foot.addColorStop(1, 'rgba(12,5,2,0.6)');
    pen.fillStyle = foot;
    pen.fillRect(0, h * 0.985, w, h * 0.015);
  };
}

// The lamps alone, drawn out tall, for the polish on the floor to give back (zero.js sheen).
export function drawMirrored(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'lighter';
  for (const [a, y, s] of ALL) for (const d of [-w, 0, w]) blot(pen, (wrap(a) / TAU) * w + d, (1 - y / WALL) * h, ((s * 1.5 + 0.06) / (TAU * R)) * w, ((s * 2.6 + 0.16) / WALL) * h, '255,255,255', Math.min(1, 0.35 + s * 3));
}

// The light on the wall as one picture, its strength and the bell's colour on it, shared by everything there.
export const wallLight = { map: { value: null }, power: { value: 6.6 }, tint: { value: new THREE.Color(1, 1, 1) } };

const VARY = '\nvarying vec3 vOnWall;';
// Light a worn material by the wall's drawing where it stands: soft from all round, more where it turns up and
// to the lamps, with a glint on what is polished. "door" for the leaves and their frame: what faces the
// corridor takes the corridor's two lamps instead. "gloss" how much of the glint it keeps.
export function onWall(materials, { door = false, gloss = 1, fill = 0.34, lift = 1.25, keen = 0 } = {}) {
  const v3 = (p) => 'vec3(' + p.map((v) => v.toFixed(3)).join(', ') + ')';
  for (const material of materials) {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey;
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      Object.assign(shader.uniforms, { onWallMap: wallLight.map, onWallPower: wallLight.power, onWallTint: wallLight.tint });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', (c) => c + VARY).replace('#include <project_vertex>', (c) => c + '\nvOnWall = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', (c) => c + VARY + '\nuniform sampler2D onWallMap;\nuniform float onWallPower;\nuniform vec3 onWallTint;')
        .replace('#include <aomap_fragment>', (c) => c + '\n{ vec3 own = vOnWall - ' + v3([CX, LEVEL, CZ]) + ';\n' +
        'vec3 eye = normalize(cameraPosition - vOnWall);\nvec3 way = inverseTransformDirection(normal, viewMatrix);\nfloat keen = exp2(2.0 + 7.0 * (1.0 - material.roughness));\n' +
        (door ? 'if (own.z > ' + (R - 0.145).toFixed(3) + ') {\n' +
          'vec3 lit = vec3(0.0); vec3 shone = vec3(0.0);\nfor (int i = 0; i < 3; i++) {\n' +
          'vec3 to = (i == 0 ? vec3(0.0, 2.85, ' + (R + 1.75).toFixed(2) + ') : i == 1 ? vec3(-1.5, 1.3, ' + (R + 0.75).toFixed(2) + ') : vec3(1.5, 1.3, ' + (R + 0.75).toFixed(2) + ')) - own;\n' +
          'float d2 = dot(to, to); to /= sqrt(d2);\nfloat fall = (i == 0 ? 5.6 : 0.75) / (0.6 + d2);\nfloat on = max(0.0, dot(way, to));\n' +
          'lit += vec3(1.0, 0.7, 0.42) * fall * on;\nshone += vec3(1.0, 0.72, 0.44) * fall * pow(max(0.0, dot(way, normalize(to + eye))), keen) * step(0.001, on); }\n' +
          'reflectedLight.indirectDiffuse += (lit + vec3(0.42, 0.3, 0.2) * (0.5 + 0.5 * way.y)) * material.diffuseColor;\nreflectedLight.indirectSpecular += shone * material.specularColor * ' + (1.6 * gloss).toFixed(2) + ' * (1.0 - 0.7 * material.roughness);\n} else {\n' : '{\n') +
        'vec2 there = vec2(atan(own.x, own.z) / 6.2831853, clamp(own.y / ' + WALL.toFixed(2) + ', 0.004, 0.996));\nthere.x += step(there.x, 0.0);\n' +
        'vec3 fall = texture2D(onWallMap, there).rgb * onWallPower * onWallTint;\n' +
        'vec3 inward = normalize(vec3(-own.x, 0.0, -own.z));\nvec3 side = vec3(inward.z, 0.0, -inward.x);\nvec3 from = normalize(inward * 0.72 + vec3(0.0, 0.62, 0.0) + side * 0.34);\n' +
        'float on = ' + fill.toFixed(2) + ' + ' + (lift - fill).toFixed(2) + ' * max(0.0, dot(way, from)) + 0.1 * max(0.0, -way.y);\n' + (keen ? 'on = on * mix(0.34, 1.0, smoothstep(-0.75, 0.1, way.y)) + ' + keen.toFixed(2) + ' * pow(max(0.0, way.y), 1.4);\n' : '') +
        'reflectedLight.indirectDiffuse += fall * on * material.diffuseColor * 0.3183;\n' +
        'reflectedLight.indirectSpecular += fall * material.specularColor * (pow(max(0.0, dot(way, normalize(from + eye))), keen) * ' + (0.55 * gloss).toFixed(2) + ' + ' + (0.04 * Math.min(1, gloss)).toFixed(3) + ') * (1.0 - 0.6 * material.roughness);\n} }');
    };
    material.customProgramCacheKey = () => key.call(material) + '-onwall' + (door ? 'd' : '') + gloss + fill + lift + keen;
  }
}

///////////////
// The lamps
///////////////

// The lamps' glass: pressed in rings, amber, its light a hot heart deep behind it that slides as one walks past,
// dark where the glass turns away into its rim, with one bright glint from above. The vertex's colour is
// [how strong, how pale, how lilac].
export function glassy() {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    toneMapped: false,
    uniforms: { tint: wallLight.tint, middle: { value: new THREE.Vector3(CX, LEVEL, CZ) } },
    vertexShader: 'varying vec2 vOn; varying vec3 vN; varying vec3 vAt; varying vec3 vK; void main() { vOn = uv; vK = color; vec4 world = modelMatrix * vec4(position, 1.0); vAt = world.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * world; }',
    fragmentShader: `
      varying vec2 vOn; varying vec3 vN; varying vec3 vAt; varying vec3 vK;
      uniform vec3 tint; uniform vec3 middle;
      void main() {
        vec3 V = normalize(cameraPosition - vAt);
        vec3 N = normalize(vN);
        vec3 inward = normalize(vec3(N.x, 0.0, N.z) + 1e-5);
        vec3 right = vec3(inward.z, 0.0, -inward.x);
        float r = length(vOn);
        vec2 slid = vec2(dot(V, right), V.y) / max(0.4, dot(V, inward));
        vec2 deep = vOn + slid * 0.3;
        float heart = exp(-dot(deep, deep) * 7.0);
        float body = exp(-dot(deep, deep) * 1.5);
        // The rings pressed in it, each lit on its upper lip and dark under it.
        float wave = r * 5.0;
        float lip = sin(wave * 6.28318) * smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(0.86, 1.0, r));
        float up = r > 0.001 ? vOn.y / r : 0.0;
        vec3 amber = mix(vec3(0.6, 0.2, 0.035), vec3(0.72, 0.31, 0.085), vK.g);
        vec3 lit = amber * (0.42 + 0.95 * body) + vec3(0.75, 0.4, 0.13) * heart;
        lit *= 1.0 + 0.24 * lip * (0.3 + 0.7 * up);
        lit *= mix(1.0, 0.3, smoothstep(0.78, 1.0, r));
        lit = mix(lit, dot(lit, vec3(0.5, 0.4, 0.1)) * vec3(1.5, 1.3, 2.7), vK.b);
        lit *= vK.r;
        float skim = pow(1.0 - max(0.0, dot(N, V)), 3.0);
        lit += vec3(0.4, 0.18, 0.06) * skim * 0.3;
        vec3 above = normalize(vec3(middle.x, middle.y + 5.0, middle.z) - vAt);
        lit += vec3(1.0, 0.9, 0.76) * pow(max(0.0, dot(N, normalize(above + V))), 140.0) * 0.8;
        gl_FragColor = vec4(lit * tint, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
// A dome of glass s in radius, "high" proud of its rim, its coordinates from -1 to 1 across it.
export function dome(s, high, sides, from = 0, arc = TAU) {
  const rows = pick(2, 2, 4);
  const ball = (s * s + high * high) / (2 * high);
  const g = sheet(sides, rows, (u, v) => { const a = from + u * arc; const r = Math.max(1e-4, s * (1 - v)); return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(ball * ball - r * r) - (ball - high)]; }, (u, v) => { const a = from + u * arc; return [Math.cos(a) * (1 - v), Math.sin(a) * (1 - v)]; });
  const [p, n] = [g.attributes.position, g.attributes.normal];
  for (let i = 0; i < p.count; i += 1) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i) + ball - high]; const l = Math.hypot(x, y, z); n.setXYZ(i, x / l, y / l, z / l); }
  return g;
}
// A band of rounded flutes round a ring, from r0 to r1, "many" of them.
export function gadroons(r0, r1, z, high, many, from = 0, arc = TAU) {
  const across = pick(2, 2, 3);
  return sheet(many * pick(2, 2, 4), across, (u, out) => {
    const v = 1 - out;
    const a = from + u * arc;
    const swell = Math.abs(Math.sin(u * many * Math.PI));
    return [Math.cos(a) * (r0 + (r1 - r0) * v), Math.sin(a) * (r0 + (r1 - r0) * v), z + high * (0.25 + 0.75 * swell) * Math.sin(Math.PI * (0.12 + 0.76 * v))];
  }, (u, v) => [v * (r1 - r0), u * arc * r1]);
}

function lampAt(pile, stucco, m, [a, y, s, kind], k) {
  const sides = pick(16, s > 0.2 ? 28 : s > 0.14 ? 24 : 18, s > 0.2 ? 44 : s > 0.14 ? 36 : 28);
  const place = hang(a, y);
  const d = Math.min(1, 0.55 + s * 1.9);
  // The plaster drawn up in a lip round it.
  if (y > 0.95 && !making.lite) stucco.put(onto(ringOf([[s * 1.02, 0.024 * d], [s * 1.17, 0.034 * d], [s * 1.32, 0.02 * d], [s * 1.55, 0]], sides), a, y));
  const put = (material, geometry, tone) => pile.lay(material, geometry, place, tone);
  const f = (list) => list.map(([r, z]) => [r * s, z * d]);
  put(m.bronze, ringOf(f(making.lite ? [[0.7, 0.004], [0.74, 0.044], [0.83, 0.042]] : [[0.7, 0.004], [0.725, 0.034], [0.785, 0.05], [0.83, 0.042]]), sides));
  if (kind === 0) put(m.brass, gadroons(s * 0.83, s * 0.98, 0.036 * d, 0.026 * d, Math.round(14 + s * 46)));
  else put(m.bronze, ringOf(f([[0.83, 0.042], [0.9, 0.03], [0.98, 0.044]]), sides));
  put(m.bronze, ringOf(f(making.lite ? [[0.98, 0.044], [1.03, 0.052], [1.075, 0]] : [[0.98, 0.044], [1.02, 0.054], [1.065, 0.036], [1.075, 0]]), sides));
  if (kind === 1) for (let q = 0; q < 12; q += 1) pile.lay(m.brass, new THREE.SphereGeometry(s * 0.055, pick(6, 5, 6), pick(4, 3, 4)), shift(place, Math.cos((q / 12) * TAU) * s * 0.905, Math.sin((q / 12) * TAU) * s * 0.905, 0.034 * d));
  if (kind === 2) for (let q = 0; q < 3; q += 1) { const b = (q / 3) * TAU + Math.PI / 2; pile.lay(m.brass, block(s * 0.36, s * 0.13, 0.02 * d, 0.004), shift(place, Math.cos(b) * s * 0.84, Math.sin(b) * s * 0.84, 0.052 * d, b)); }
  const strong = (y < 0.9 ? 0.62 : 0.86) + 0.2 * hash(k * 7.3);
  put(m.glass, dome(s * 0.72, 0.022 * d + s * 0.12, sides).translate(0, 0, 0.013 * d), new THREE.Color(strong, 0.35 + 0.5 * hash(k * 3.3), 0));
}

///////////////
// The dado
///////////////

const GROUND = 0.014;                                // how far the dado's boards stand off the wall
function dado(pile, stucco, m) {
  // Skirting, boards and rail, a line of bronze let into it; not behind the bookcase.
  for (const [a0, a1] of [[22 * DEG, 1.95], [2.755, 338 * DEG]]) {
    pile.lay(m.wood, course([[0, 0.05], [0.115, 0.05], [0.128, 0.046], [0.136, 0.034], [0.15, 0.03], [0.165, 0.028], [0.176, GROUND]], a0, a1), new THREE.Matrix4());
    pile.lay(m.well, course([[0.17, GROUND], [0.81, GROUND]], a0, a1), new THREE.Matrix4());   // the ground darker than what is carved on it
    pile.lay(m.wood, course([[0.8, GROUND], [0.808, 0.03], [0.822, 0.036], [0.862, 0.036], [0.872, 0.046], [0.886, 0.064], [0.898, 0.07], [0.926, 0.072], [0.94, 0.066], [0.948, 0.05], [0.954, 0.02], [0.956, 0]], a0, a1), new THREE.Matrix4());
    pile.lay(m.bronze, course([[0.835, 0.035], [0.838, 0.041], [0.842, 0.043], [0.846, 0.041], [0.849, 0.035]], a0, a1), new THREE.Matrix4());
    pile.lay(m.bronze, course([[0.02, 0.049], [0.024, 0.054], [0.03, 0.054], [0.034, 0.049]], a0, a1), new THREE.Matrix4());
  }
  const nights = new Set(NIGHTS.map(([a]) => Math.round(a / PER - 0.5)));
  const wide = PER * R;
  const [w, y0, y1] = [wide - 0.078, 0.19, 0.795];
  const [h, mid] = [y1 - y0, (y0 + y1) / 2];
  const bolection = pick(0, 1, 0) ? [[-0.026, GROUND], [-0.016, 0.058], [0.0, 0.058], [0.007, 0.03]] : [[-0.027, GROUND], [-0.024, 0.034], [-0.018, 0.052], [-0.009, 0.061], [0.0, 0.058], [0.004, 0.044], [0.007, 0.03]];
  const fillet = [[-0.041, GROUND], [-0.039, 0.024], [-0.034, 0.024], [-0.032, GROUND]];
  const sides = pick(14, 18, 30);
  for (let n = 4; n < 56; n += 1) {
    const a = (n + 0.5) * PER;
    if (a + PER / 2 > 1.98 && a - PER / 2 < 2.72) continue;
    const place = hang(a, mid);
    const put = (material, geometry, x = 0, y = 0, z = 0, turn = 0) => pile.lay(material, geometry, shift(place, x, y, z, turn));
    pile.lay(m.wood, block(0.078, h + 0.03, 0.052, 0.007, n), hang(n * PER, mid, GROUND));
    const oblong = (ow, oh, y, raised = true) => {
      for (const side of border(ow, oh, bolection)) put(m.wood, side, 0, y);
      for (const side of border(ow, oh, fillet)) put(m.bronze, side, 0, y);
      if (!raised) return;
      for (const side of border(ow - 0.15, oh - 0.15, [[0, 0.054], [0.004, 0.052], [0.008, 0.042], [0.04, GROUND + 0.002]])) put(m.wood, side, 0, y);
      put(m.wood, plain(ow - 0.15, oh - 0.15, 0.054), 0, y);
    };
    const kind = nights.has(n) ? 3 : [2, 1, 0, 1, 2][n % 5];
    if (kind === 2) { oblong(w, h * 0.6, -h * 0.2); oblong(w, h * 0.34, h * 0.33); continue; }
    oblong(w, h, 0, false);
    if (kind === 0) {
      // A roundel turned in the wood, as the ship had them once.
      put(m.wood, ringOf([[0.0, 0.07], [0.018, 0.068], [0.03, 0.054], [0.04, 0.03], [0.1, 0.02], [0.112, 0.038], [0.126, 0.062], [0.14, 0.066], [0.152, 0.05], [0.16, 0.026], [0.174, 0.044], [0.186, 0.04], [0.192, GROUND]], sides));
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(m.wood, ringOf([[0, 0.044], [0.012, 0.042], [0.022, 0.028], [0.03, GROUND]], pick(8, 8, 16)), sx * (w / 2 - 0.06), sy * (h / 2 - 0.065));
      continue;
    }
    if (kind === 3) { for (const s of [-1, 1]) put(m.wood, ringOf([[0, 0.044], [0.018, 0.04], [0.032, GROUND]], pick(8, 10, 18)), 0, s * (h / 2 - 0.075)); continue; }
    // A sentence carved in rings, no two the same.
    const rim = (r, t) => [[r - t, GROUND], [r - t * 0.55, GROUND + 0.034], [r + t * 0.45, GROUND + 0.034], [r + t, GROUND]];
    put(m.wood, ringOf(rim(0.172, 0.017), sides));
    put(m.wood, ringOf(rim(0.128, 0.008), sides));
    for (let q = 0; q < 4; q += 1) {
      const b = TAU * (q / 4 + 0.2 * hash(n * 3.1 + q)) + n;
      const r = 0.03 + 0.03 * hash(n * 5.3 + q * 2.1);
      const d = q % 2 ? 0.172 : 0.085;
      put(m.wood, ringOf(rim(r, 0.01), pick(10, 12, 18)), Math.cos(b) * d, Math.sin(b) * d);
      if (q % 2) put(m.gilt, ringOf([[0, GROUND + 0.03], [0.009, GROUND + 0.026], [0.015, GROUND]], pick(6, 6, 12)), Math.cos(b) * d, Math.sin(b) * d);
    }
    for (const s of [-1, 1]) put(m.wood, bar([[-w / 2 + 0.05, s * (h / 2 - 0.05), 0.016], [0, s * (h / 2 - 0.085), 0.022], [w / 2 - 0.05, s * (h / 2 - 0.05), 0.016]], 0.011, pick(8, 8, 12), pick(4, 4, 6)));
  }
}

///////////////
// Frieze and cornice
///////////////

function crowned(pile, stucco, m) {
  const [a0, a1] = [19 * DEG, 341 * DEG];
  const none = new THREE.Matrix4();
  pile.lay(m.enamel, course([[3.46, 0.012], [3.7, 0.012]], a0, a1), none);
  pile.lay(m.gilt, course([[3.415, 0], [3.42, 0.02], [3.43, 0.03], [3.444, 0.032], [3.452, 0.024], [3.462, 0.022], [3.466, 0.012]], a0, a1), none);
  pile.lay(m.gilt, course([[3.694, 0.012], [3.698, 0.024], [3.706, 0.03], [3.716, 0.028], [3.722, 0.018]], a0, a1), none);
  stucco.put(course([[3.715, 0], [3.72, 0.03], [3.738, 0.034], [3.75, 0.05], [3.768, 0.055]], a0, a1));
  stucco.put(course([[3.768, 0.055], [3.86, 0.06], [3.868, 0.13], [3.885, 0.15], [3.925, 0.152], [3.94, 0.166], [3.958, 0.17], [3.97, 0.15], [4.0, 0.1]], 0.001, TAU - 0.001));
  // Brackets under it, each a scroll.
  const scroll = [[0, 0.0], [0.004, 0.022], [0.014, 0.036], [0.03, 0.042], [0.044, 0.038], [0.054, 0.05], [0.068, 0.078], [0.086, 0.092], [0.098, 0.092]];
  const each = 3 * DEG;
  for (let n = 7; n < 114; n += 1) {
    const place = hang((n + 0.5) * each, 3.768, 0.055);
    const g = strips(scroll, [{ p: [-0.032, 0, 0], e: [0, 1, 0], f: [0, 0, 1], s: 0 }, { p: [0.032, 0, 0], e: [0, 1, 0], f: [0, 0, 1], s: 0.064 }]);
    pile.lay(m.gilt, g, place);
    if (LOW || making.lite) continue;
    const shape = new THREE.Shape([[0, 0], ...scroll.map(([y, z]) => [z, y]), [0, 0.098]].map(([z, y]) => new THREE.Vector2(z, y)));
    for (const s of [-1, 1]) pile.lay(m.gilt, new THREE.ShapeGeometry(shape).rotateY((-s * Math.PI) / 2).scale(1, 1, s < 0 ? 1 : 1), place.clone().multiply(new THREE.Matrix4().makeTranslation(s * 0.032, 0, 0)));
  }
  // The script along the frieze: rings within and across rings, gilt on the blue, a sentence that does not repeat.
  const rim = (r, t) => [[r - t, 0.012], [r, 0.022], [r + t, 0.012]];
  const step = 6.4 * DEG;
  for (let n = 0; n < 50; n += 1) {
    const a = 22 * DEG + n * step;
    if (a > a1 - 0.03) break;
    const [k, j, i] = [hash(n * 2.3), hash(n * 5.9), hash(n * 8.7)];
    const big = 0.07 + 0.028 * k;
    const place = hang(a, 3.58 + (big < 0.085 ? (j - 0.5) * 0.03 : 0));
    pile.lay(m.gilt, ringOf(rim(big, 0.0065), pick(14, 14, 24)), place);
    const b = j * TAU;
    const r = 0.02 + 0.022 * i;
    pile.lay(m.gilt, ringOf(rim(r, 0.0045), pick(8, 8, 13)), shift(place, Math.cos(b) * (big - r * 0.3), Math.sin(b) * (big - r * 0.3), 0.001));
    pile.lay(m.gilt, ringOf(rim(big * 0.55, 0.0035), pick(10, 10, 16)), shift(place, -Math.cos(b) * big * 0.3, -Math.sin(b) * big * 0.3, 0));
    if (n % 2) pile.lay(m.gilt, new THREE.SphereGeometry(0.0085, 8, 5), shift(place, -Math.cos(b) * big * 0.32, -Math.sin(b) * big * 0.32, 0.016));
    pile.lay(m.gilt, bar([[big + 0.01, 0.01, 0.014], [big + 0.09, 0.03 * (i - 0.5) - 0.01, 0.017], [step * R - 0.09, 0.012, 0.014]], 0.0042, pick(4, 4, 8), pick(4, 3, 4)), place);
  }
  // Strapwork in the plaster: a great ring to a bay behind what hangs there, others struck through it.
  const strap = (t) => [[-t, 0], [-t * 0.45, 0.012], [t * 0.45, 0.012], [t, 0]];
  const ringed = (a, y, r, t = 0.02, from = 0, arc = TAU) => stucco.put(onto(ringOf(strap(t).map(([g, f]) => [g + r, f]), Math.ceil((LOW ? 14 : 34) * Math.sqrt(r * 4) * (arc / TAU)) + 2, from, arc), a * DEG, y));
  for (const [a, y, r] of [[41, 2.02, 1.13], [75, 1.98, 1.1], [285, 2.06, 0.84], [319, 2.06, 1.14], [221, 2.12, 0.78], [101.5, 1.98, 0.68]]) { ringed(a, y, Math.min(r, 1.13)); ringed(a, y, r - 0.07, 0.009); }
  for (const [a, y, r] of [[30.6, 3.0, 0.3], [51, 1.3, 0.26], [66, 2.72, 0.24], [83.6, 2.5, 0.3], [277.4, 2.44, 0.26], [292.6, 1.7, 0.28], [308.6, 1.34, 0.24], [330, 2.62, 0.3], [215.4, 2.4, 0.24], [228, 1.72, 0.26], [107, 1.98, 0.2]]) { ringed(a, y, r, 0.014); ringed(a + 1.2, y + 0.05, r * 0.42, 0.01); }
}

///////////////
// Coral
///////////////

// The ship's own coral, as in its corridors and round its console: at each seam between bays a stem as thick as a
// thigh, bent and fluted, rooted over the floor's edge and parted low down in two. One limb climbs on to a rib of
// the dome and lies along it; the other leans over what hangs beside it and goes into the cornice. By the door
// two heavier ones lean together over the arch and cross.
function growths(pile, m, vault) {
  const spot = (deg, r, y) => [Math.sin(deg * DEG) * r, y, Math.cos(deg * DEG) * r];
  const off = (p) => new THREE.Vector3(-p.x, p.y > 3.6 ? -p.length() * 0.7 : 0.2, -p.z).normalize();
  const up = (deg, t, sink = 0.02) => { const [r, y] = vault(t); return spot(deg, r - sink, y); };
  const grown = (build) => {
    const c = cast(99, making.lite);
    build(c, (list, girth, seed, segs, sides, how) => c.coral(list, girth, { seed, root: 0.1, end: 0, away: off, segs: pick(Math.ceil(segs / 2), Math.ceil(segs * 0.6), segs), sides: pick(Math.ceil(sides / 2) + 1, Math.ceil(sides * 0.7), sides), ...how }));
    const g = c.done(false);
    // How open to the light each point is, and the browner root: a colour of its own.
    const [trait, ink] = [g.attributes.trait, g.attributes.ink];
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: trait.count }, (_, i) => { const o = 0.16 + 0.84 * Math.min(1, Math.max(0, trait.getW(i))); return [0, 1, 2].map((q) => ink.array[i * 4 + q] * o); }).flat(), 3));
    pile.lay(m.coral, g, new THREE.Matrix4().makeTranslation(CX, LEVEL, CZ));
  };
  CORALS.forEach((deg, i) => grown((c, seen) => {
    const seed = 1.3 + i * 2.9;
    const k = i % 2 ? -1 : 1;                        // which way its second limb leans
    const j = (n) => (hash(seed * 3.7 + n) - 0.5) * 0.7;
    const on = (dx, r, y) => spot(deg + k * dx, r, y);
    seen([on(0.2, 4.93, -0.1), on(-0.5 + j(1), 4.94, 0.42), on(-1.7 + j(2), 4.95, 0.95), on(-0.7, 4.95, 1.45), on(0.5, 4.95, 1.85), on(0.9, 5.06, 2.2)],
      [[0.25, 0.15], [0.2, 0.125], [0.18, 0.115], [0.195, 0.115], [0.16, 0.09], [0.1, 0.05]], seed, 24, 15, { root: 0.5 });
    seen([on(-1.2, 4.97, 0.9), on(-1.7, 4.94, 1.5), on(-2.5 + j(3), 4.93, 2.05), on(-2.6 + j(4), 4.93, 2.6), on(-1.5, 4.91, 3.15), on(-0.3, 4.83, 3.62), up(deg, 0.04, 0.04), up(deg, 0.14, 0.06), up(deg, 0.25, 0.06), up(deg, 0.36, 0.04), up(deg, 0.45, -0.12)],
      [[0.1, 0.07], [0.145, 0.1], [0.15, 0.105], [0.135, 0.1], [0.14, 0.105], [0.125, 0.105], [0.12, 0.1], [0.105, 0.09], [0.09, 0.08], [0.07, 0.06]], seed + 1.1, 36, 13);
    seen([on(-1.0, 4.97, 0.98), on(0.9, 4.94, 1.5), on(3.2, 4.94, 2.02), on(4.9 + j(5), 4.94, 2.6), on(5.6 + j(6), 4.93, 3.05), on(6.9, 4.95, 3.34), on(8.3, 5.09, 3.56)],
      [[0.1, 0.07], [0.15, 0.105], [0.15, 0.1], [0.135, 0.095], [0.14, 0.1], [0.125, 0.1], [0.11, 0.09]], seed + 2.3, 30, 13, { end: 0.35 });
    // A third, short, off the leaning one and back into the wall; and a stub low on the other side.
    seen([on(4.2, 4.96, 2.35), on(3.1, 4.91, 2.8), on(2.3 + j(7), 4.94, 3.14), on(2.7, 5.09, 3.4)], [[0.075, 0.06], [0.09, 0.075], [0.085, 0.07], [0.08, 0.065]], seed + 4.1, 16, 10, { end: 0.35 });
    seen([on(-2.0, 4.97, 2.2), on(-3.7, 4.92, 2.42), on(-4.1, 4.95, 2.64), on(-4.0, 5.08, 2.8)], [[0.08, 0.06], [0.075, 0.06], [0.06, 0.05]], seed + 5.2, 10, 9);
    for (const [s, far, y, g] of [[1, 5.2, 0.3, 0.105], [-1, 4.4, 0.24, 0.09], [1, 2.6, 0.42, 0.08]]) seen([on(0, 4.95, y), on(s * far * 0.42, 4.84, y * 0.42), on(s * far * 0.78, 4.8 - 0.06 * (g < 0.09), 0.03), on(s * far, 4.84, -0.07)], [[g, g * 0.8], [g * 0.8, g * 0.65], [g * 0.5, g * 0.42]], seed + far, 10, 8);
    c.crust(on(0, 4.9, -0.02), [-Math.sin(deg * DEG) * 0.4, 1, -Math.cos(deg * DEG) * 0.4], 0.33, seed + 2);
    for (const [dx, y, r] of [[7.9, 3.5, 0.25], [2.6, 3.34, 0.19]]) c.crust(on(dx, 4.985, y), [-Math.sin((deg + k * dx) * DEG), 0, -Math.cos((deg + k * dx) * DEG)], r, seed + dx);
    c.crust(on(-0.4, 4.93, 3.74), [-Math.sin(deg * DEG), -0.35, -Math.cos(deg * DEG)], 0.27, seed - 0.4);
  }));
  for (const side of [-1, 1]) grown((c, seen) => {
    const seed = side > 0 ? 5.1 : 8.4;
    const on = (list) => list.map(([x, y, z]) => [x * side, y, z]);
    seen(on([[1.94, -0.1, 4.52], [1.9, 0.45, 4.6], [1.83, 1.0, 4.66], [1.9, 1.5, 4.65], [1.94, 1.95, 4.64], [2.0, 2.3, 4.72]]), [[0.27, 0.16], [0.21, 0.125], [0.185, 0.11], [0.2, 0.115], [0.16, 0.09], [0.1, 0.05]], seed, 24, 15, { root: 0.5 });
    // Over the arch: one goes on across the other and up the rib over the door, the other stops in it.
    seen([...on([[1.86, 0.95, 4.69], [1.86, 1.5, 4.66], [1.9, 2.05, 4.63], [1.83, 2.55, 4.62], [1.6, 3.0, 4.63], [1.22, 3.36, 4.66], [0.78, 3.62, 4.68]]), ...(side > 0 ? [[0.34, 3.82, 4.68], up(0.6, 0.02, 0.08), up(-0.4, 0.1, 0.075), up(0, 0.2, 0.06), up(0, 0.3, 0.05), up(0, 0.39, -0.12)] : on([[0.34, 3.7, 4.72], [0.04, 3.78, 4.74], [-0.2, 3.86, 4.86]]))],
      [[0.1, 0.07], [0.15, 0.1], [0.155, 0.105], [0.15, 0.11], [0.15, 0.115], [0.14, 0.11], [0.125, 0.1], [0.11, 0.09], [0.08, 0.07]], seed + 1.1, 40, 13);
    seen(on([[1.86, 1.05, 4.68], [1.98, 1.6, 4.62], [2.16, 2.1, 4.54], [2.3, 2.6, 4.45], [2.3, 3.04, 4.42], [2.42, 3.32, 4.36], [2.56, 3.56, 4.42]]), [[0.1, 0.07], [0.145, 0.1], [0.145, 0.1], [0.135, 0.095], [0.13, 0.1], [0.12, 0.095], [0.11, 0.09]], seed + 2.3, 30, 13, { end: 0.35 });
    seen(on([[1.72, 2.75, 4.64], [1.86, 3.1, 4.6], [1.8, 3.45, 4.62], [1.55, 3.72, 4.66], [1.5, 3.98, 4.86]]), [[0.075, 0.06], [0.085, 0.07], [0.075, 0.065], [0.055, 0.05]], seed + 4.1, 16, 10);
    for (const [x, z, y, g] of [[1.46, 4.5, 0.24, 0.09], [2.36, 4.2, 0.32, 0.11], [2.1, 4.26, 0.4, 0.08]]) seen(on([[1.9, y, 4.6], [1.9 + (x - 1.9) * 0.45, y * 0.42, 4.6 + (z - 4.6) * 0.5], [1.9 + (x - 1.9) * 0.82, 0.03, 4.6 + (z - 4.6) * 0.85], [x, -0.07, z]]), [[g, g * 0.8], [g * 0.8, g * 0.65], [g * 0.5, g * 0.42]], seed + x, 10, 8);
    c.crust([1.92 * side, -0.02, 4.52], [-0.3 * side, 1, -0.4], 0.33, seed + 2);
    c.crust([2.5 * side, 3.5, 4.32], [-0.5 * side, 0, -0.86], 0.25, seed + 6);
  });
}

// The coral's skin: the pictures its castings in the corridors wear (halls/), here on a standard material.
export function coralled(material) {
  const read = new URL(import.meta.url).protocol !== 'file:';
  const come = { value: 0 };
  const open = (name, done) => {
    if (!read) return null;
    const t = new THREE.TextureLoader().load(new URL('./halls/' + name + '.jpg', import.meta.url).href, done);
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const marks = { value: open('coral-wear', () => { come.value = 1; }) };
  if (!marks.value) return;
  if (!LOW) { material.normalMap = open('coral-slope'); material.normalScale.set(2.1, 2.1); }
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    was.call(material, shader, renderer);
    Object.assign(shader.uniforms, { coralMarks: marks, coralCome: come });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', (c) => c + '\nvarying vec2 vCoral;').replace('#include <uv_vertex>', (c) => c + '\nvCoral = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', (c) => c + '\nvarying vec2 vCoral;\nuniform sampler2D coralMarks;\nuniform float coralCome;').replace('#include <color_fragment>', (c) => c + '\nif (coralCome > 0.5) { vec3 marks = texture2D(coralMarks, vCoral).rgb; vec3 base = diffuseColor.rgb * (0.4 + 1.05 * marks.r); base = mix(base, base * vec3(0.56, 0.4, 0.24), marks.b * 0.85); diffuseColor.rgb = mix(base * vec3(0.26, 0.17, 0.1), base, marks.g); }');
  };
  material.customProgramCacheKey = () => key.call(material) + '-coral';
}

///////////////
// Pictures
///////////////

const far = (pen, w, h, ink, base, rough, seed, n = 40) => { pen.fillStyle = ink; pen.beginPath(); pen.moveTo(0, h); let y = 0; for (let i = 0; i <= n; i += 1) { y = y * 0.6 + rough * (hash(seed * 7 + i) - 0.3) * 0.6; pen.lineTo((i / n) * w, h * (base - y)); } pen.lineTo(w, h); pen.fill(); };
const sky = (pen, w, h, stops) => { const g = pen.createLinearGradient(0, 0, 0, h); for (const [t, ink] of stops) g.addColorStop(t, ink); pen.fillStyle = g; pen.fillRect(0, 0, w, h); };
// Strokes of a loaded brush along a flow, each its own tone between two inks.
function brushed(pen, w, h, n, seed, put) {
  pen.lineCap = 'round';
  for (let k = 0; k < n; k += 1) {
    const [x, y] = [hash(k * 1.31 + seed) * w, hash(k * 2.17 + seed) * h];
    const s = put(x / w, y / h, hash(k * 3.7 + seed), hash(k * 5.3 + seed));
    if (!s) continue;
    const { a, l, wide, ink } = s;
    pen.strokeStyle = ink;
    pen.lineWidth = wide * w;
    pen.beginPath();
    pen.moveTo(x - Math.cos(a) * l * w * 0.5, y - Math.sin(a) * l * w * 0.5);
    pen.quadraticCurveTo(x + Math.sin(a) * l * w * 0.12, y - Math.cos(a) * l * w * 0.12, x + Math.cos(a) * l * w * 0.5, y + Math.sin(a) * l * w * 0.5);
    pen.stroke();
  }
}
const ink3 = (a, b, t, alpha = 1) => 'rgba(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ',' + alpha + ')';

const PAINT = {
  // Woman Wept: a sea that froze in a storm, waves a hundred feet high stopped as they broke, under a green night;
  // two small figures with a lantern in the lee of the greatest.
  wept(pen, w, h) {
    sky(pen, w, h, [[0, '#0A1626'], [0.35, '#1C3C4C'], [0.6, '#4E7C7C'], [0.72, '#9CB49C'], [1, '#20384A']]);
    brushed(pen, w, h * 0.7, 1500, 3, (x, y, p, q) => ({ a: -0.25 + 0.5 * Math.sin(x * 5 + y * 3), l: 0.05 + 0.06 * p, wide: 0.004, ink: ink3([14, 32, 52], [120, 160, 150], y * 0.8 + 0.3 * (q - 0.5), 0.25) }));
    for (let k = 0; k < 90; k += 1) { pen.fillStyle = 'rgba(236,244,226,' + (0.25 + 0.6 * hash(k * 3)) + ')'; pen.beginPath(); pen.arc(hash(k * 1.7) * w, hash(k * 2.9) ** 1.4 * h * 0.5, w * 0.0008 + w * 0.0011 * hash(k * 5), 0, TAU); pen.fill(); }
    blot(pen, w * 0.72, h * 0.2, w * 0.2, w * 0.2, '196,226,206', 0.5);
    pen.fillStyle = '#EEF4DE'; pen.beginPath(); pen.arc(w * 0.72, h * 0.2, w * 0.028, 0, TAU); pen.fill();
    blot(pen, w * 0.73, h * 0.21, w * 0.02, w * 0.02, '150,176,160', 0.5);
    // Each wave: a back that climbs and a crest that curls over to the left, stopped; pale at its lip, green where
    // the moon comes through it, dark in its hollow.
    const wave = (x, base, size, k) => {
      const X = (u) => (x + u * size) * w;
      const Y = (v) => (base - v * size) * h;
      const body = pen.createLinearGradient(X(-0.4), Y(1), X(0.5), Y(0));
      for (const [t, ink] of [[0, '#D8EEDC'], [0.18, '#8CC4B4'], [0.42, '#3C8488'], [0.75, '#1C4A5E'], [1, '#0E2638']]) body.addColorStop(t, ink);
      pen.fillStyle = body;
      pen.beginPath();
      pen.moveTo(X(-0.62), Y(0));
      pen.bezierCurveTo(X(-0.2), Y(0.06), X(-0.12), Y(0.5), X(-0.34), Y(0.72));
      pen.bezierCurveTo(X(-0.5), Y(0.8), X(-0.56), Y(0.7), X(-0.6), Y(0.56));
      pen.bezierCurveTo(X(-0.62), Y(0.92), X(-0.3), Y(1.1), X(0.02), Y(0.94));
      pen.bezierCurveTo(X(0.4), Y(0.72), X(0.6), Y(0.2), X(1.1), Y(0));
      pen.closePath();
      pen.save(); pen.fill(); pen.clip();
      for (let i = 0; i < 46; i += 1) {
        const t = i / 46;
        pen.strokeStyle = i % 3 ? 'rgba(214,240,226,' + (0.1 + 0.2 * hash(i + k)) + ')' : 'rgba(8,30,46,0.3)';
        pen.lineWidth = w * size * (0.004 + 0.008 * hash(i * 3 + k));
        pen.beginPath();
        pen.moveTo(X(1.1 - t * 1.1), Y(0));
        pen.bezierCurveTo(X(0.5 - t * 0.6), Y(0.34 + 0.2 * t), X(0.2 - t * 0.5), Y(1.02 - t * 0.12), X(-0.3 - 0.3 * t), Y(0.94 - 0.36 * t));
        pen.stroke();
      }
      pen.restore();
      // Ice hanging from the lip.
      for (let i = 0; i < 22; i += 1) { const u = -0.6 + 0.3 * (i / 22); const v = 0.58 + 0.2 * Math.sin((i / 22) * 1.7); const l = 0.05 + 0.13 * hash(i * 7 + k); pen.fillStyle = i % 2 ? 'rgba(226,246,234,0.85)' : 'rgba(120,180,176,0.8)'; pen.beginPath(); pen.moveTo(X(u), Y(v)); pen.lineTo(X(u + 0.014), Y(v)); pen.lineTo(X(u + 0.006), Y(v - l)); pen.fill(); }
    };
    wave(0.86, 0.72, 0.22, 1); wave(0.12, 0.74, 0.26, 2); wave(0.52, 0.76, 0.3, 3); wave(1.02, 0.86, 0.46, 4); wave(0.4, 0.9, 0.66, 5);
    sky2(pen, w, h);
    for (const [x, y, s] of [[0.225, 0.905, 1], [0.243, 0.91, 0.82]]) { pen.fillStyle = '#0A1018'; pen.beginPath(); pen.ellipse(x * w, y * h - s * h * 0.024, w * 0.0044, h * 0.026 * s, 0, 0, TAU); pen.fill(); pen.beginPath(); pen.arc(x * w, y * h - s * h * 0.054, w * 0.0036, 0, TAU); pen.fill(); }
    blot(pen, w * 0.236, h * 0.885, w * 0.07, w * 0.05, '255,196,96', 0.75);
    pen.fillStyle = '#FFF0C0'; pen.beginPath(); pen.arc(w * 0.2345, h * 0.885, w * 0.0028, 0, TAU); pen.fill();
  },
  // Darillium: two towers of rock at the last of a sunset that takes twenty four years.
  towers(pen, w, h) {
    sky(pen, w, h, [[0, '#28223E'], [0.3, '#6A3E54'], [0.55, '#C8704A'], [0.7, '#F4BC68'], [0.76, '#8E4E38'], [1, '#22141A']]);
    brushed(pen, w, h * 0.74, 1300, 9, (x, y, p, q) => ({ a: 0.1 * Math.sin(x * 7), l: 0.1 + 0.1 * p, wide: 0.007, ink: ink3([70, 44, 74], [255, 196, 112], y * 1.1 - 0.1 + 0.3 * (q - 0.5), 0.28) }));
    blot(pen, w * 0.5, h * 0.68, w * 0.5, h * 0.2, '255,226,150', 0.7);
    far(pen, w, h, 'rgba(110,56,56,0.8)', 0.72, 0.07, 3);
    for (const [x, wide, tall, s] of [[0.36, 0.15, 0.62, 1], [0.64, 0.13, 0.55, 2]]) {
      const lit = pen.createLinearGradient((x - wide / 2) * w, 0, (x + wide / 2) * w, 0);
      for (const [t, ink] of s === 1 ? [[0, '#2A1620'], [0.7, '#7A3C30'], [1, '#F0A458']] : [[0, '#F0A458'], [0.3, '#7A3C30'], [1, '#2A1620']]) lit.addColorStop(t, ink);
      pen.fillStyle = lit;
      pen.beginPath();
      pen.moveTo((x - wide * 0.8) * w, h * 0.84);
      for (let i = 0; i <= 14; i += 1) pen.lineTo((x - wide * (0.62 - 0.26 * (i / 14)) + 0.012 * (hash(i + s * 9) - 0.5)) * w, h * (0.84 - tall * (i / 14)));
      for (let i = 14; i >= 0; i -= 1) pen.lineTo((x + wide * (0.62 - 0.3 * (i / 14)) + 0.012 * (hash(i + s * 17) - 0.5)) * w, h * (0.84 - tall * (i / 14) - (i === 14 ? 0.03 : 0)));
      pen.fill();
      for (let i = 0; i < 26; i += 1) { pen.fillStyle = i % 2 ? 'rgba(30,12,18,0.4)' : 'rgba(255,190,110,0.14)'; pen.fillRect((x + (hash(i * 3 + s) - 0.5) * wide * 0.8) * w, h * (0.84 - tall * hash(i * 5 + s)), w * 0.006, h * 0.09 * hash(i * 7)); }
      // The wind's holes, that sing.
      for (let i = 0; i < 9; i += 1) { pen.fillStyle = '#1A0C14'; pen.beginPath(); pen.ellipse((x + (hash(i * 11 + s) - 0.5) * wide * 0.5) * w, h * (0.8 - tall * (0.15 + 0.75 * hash(i * 13 + s))), w * 0.007, h * 0.012, 0, 0, TAU); pen.fill(); }
    }
    far(pen, w, h, '#1C1016', 0.84, 0.05, 11);
    // A terrace with a table laid for two, and its lamp.
    pen.fillStyle = '#0E080C'; pen.fillRect(0, h * 0.93, w, h * 0.07);
    for (let i = 0; i < 24; i += 1) pen.fillRect((i / 24) * w + w * 0.012, h * 0.885, w * 0.01, h * 0.05);
    pen.fillRect(0, h * 0.878, w, h * 0.01);
    pen.fillRect(w * 0.44, h * 0.9, w * 0.12, h * 0.008); pen.fillRect(w * 0.495, h * 0.9, w * 0.01, h * 0.04);
    blot(pen, w * 0.5, h * 0.885, w * 0.09, h * 0.05, '255,214,120', 0.9);
  },
  // The home constellation as he remembers it, in ink on vellum, rings of the old script about it.
  chart(pen, w, h) {
    pen.fillStyle = '#CDAA76'; pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k += 1) blot(pen, hash(k * 3) * w, hash(k * 5) * h, w * 0.3, h * 0.18, k % 2 ? '104,64,28' : '240,214,164', 0.14);
    pen.strokeStyle = pen.fillStyle = '#3A2010';
    const c = [w * 0.5, h * 0.43];
    const ring = (r, x = c[0], y = c[1], wide = 1.4) => { pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r * w, 0, TAU); pen.stroke(); };
    for (const r of [0.41, 0.4, 0.3, 0.2, 0.1]) ring(r);
    for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; const l = k % 6 ? 0.012 : 0.03; pen.lineWidth = 1.2; pen.beginPath(); pen.moveTo(c[0] + Math.cos(a) * w * 0.4, c[1] + Math.sin(a) * w * 0.4); pen.lineTo(c[0] + Math.cos(a) * w * (0.4 - l), c[1] + Math.sin(a) * w * (0.4 - l)); pen.stroke(); }
    const stars = Array.from({ length: 13 }, (_, k) => [c[0] + (hash(k * 2.1) - 0.5) * w * 0.62, c[1] + (hash(k * 4.7) - 0.5) * w * 0.58]);
    pen.lineWidth = 1.6;
    pen.beginPath(); stars.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke();
    stars.forEach(([x, y], k) => { const s = w * (0.011 + 0.012 * hash(k * 9)); pen.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU - Math.PI / 2; const r = i % 2 ? s * 0.4 : s; pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } pen.fillStyle = k === 6 ? '#A02A14' : '#3A2010'; pen.fill(); });
    ring(0.04, stars[6][0], stars[6][1], 2);
    gallifreyan(pen, w * 0.2, h * 0.87, w * 0.11, '#3A2010', 4);
    gallifreyan(pen, w * 0.8, h * 0.87, w * 0.11, '#3A2010', 12);
    pen.textAlign = 'center';
    pen.fillStyle = '#3A2010';
    pen.font = 'italic ' + Math.round(h * 0.034) + 'px Georgia, serif';
    pen.fillText('ten - zero - eleven', w / 2, h * 0.85);
    pen.fillText('by zero - zero', w / 2, h * 0.89);
    pen.fillText('home', stars[6][0] + w * 0.085, stars[6][1] + h * 0.03);
    pen.lineWidth = 3; pen.strokeRect(w * 0.03, h * 0.022, w * 0.94, h * 0.956); pen.lineWidth = 1; pen.strokeRect(w * 0.045, h * 0.034, w * 0.91, h * 0.932);
  },
  // Apple grass on a hill over the river, and the city across it.
  apple(pen, w, h) {
    sky(pen, w, h, [[0, '#5E9CC0'], [0.4, '#B4D4D0'], [0.55, '#F2E2B4'], [1, '#86B048']]);
    brushed(pen, w, h * 0.5, 700, 21, (x, y, p) => ({ a: 0.1, l: 0.08, wide: 0.008, ink: p > 0.6 ? 'rgba(255,250,226,0.3)' : 'rgba(90,150,180,0.18)' }));
    for (let k = 0; k < 34; k += 1) { const x = 0.16 + 0.68 * hash(k * 3.3); const tall = 0.08 + 0.3 * hash(k * 5.1) * Math.sin(((x - 0.1) / 0.8) * Math.PI); const g = pen.createLinearGradient(0, h * (0.56 - tall), 0, h * 0.56); g.addColorStop(0, k % 2 ? '#8CA4B4' : '#B4C2C4'); g.addColorStop(1, '#D2D0B4'); pen.fillStyle = g; pen.beginPath(); pen.moveTo(x * w - w * 0.013, h * 0.57); pen.lineTo(x * w - w * 0.008, h * (0.56 - tall)); pen.lineTo(x * w, h * (0.52 - tall)); pen.lineTo(x * w + w * 0.008, h * (0.56 - tall)); pen.lineTo(x * w + w * 0.013, h * 0.57); pen.fill(); }
    pen.fillStyle = '#9CC4C4'; pen.fillRect(0, h * 0.555, w, h * 0.06);
    pen.fillStyle = '#7CA83E'; pen.beginPath(); pen.moveTo(0, h * 0.62); pen.quadraticCurveTo(w * 0.4, h * 0.54, w, h * 0.72); pen.lineTo(w, h); pen.lineTo(0, h); pen.fill();
    brushed(pen, w, h, 2600, 33, (x, y, p, q) => (y < 0.6 + 0.1 * x ? null : { a: -1.4 + 0.5 * (q - 0.5) + 0.3 * Math.sin(x * 8), l: 0.02 + 0.035 * y, wide: 0.004, ink: ink3([58, 96, 28], [206, 224, 116], p, 0.7) }));
    pen.fillStyle = '#5A3420'; pen.fillRect(w * 0.6, h * 0.72, w * 0.12, h * 0.035); pen.fillStyle = '#7A2A20'; pen.fillRect(w * 0.6, h * 0.715, w * 0.12, h * 0.014);
  },
  // A sailing ship with nobody about on her, a clock where her figurehead should be.
  ship(pen, w, h) {
    sky(pen, w, h, [[0, '#3E5460'], [0.45, '#A8A48C'], [0.6, '#E8CC92'], [0.62, '#7E8C7C'], [1, '#1C2C30']]);
    brushed(pen, w, h, 900, 41, (x, y, p) => ({ a: 0.03, l: 0.09, wide: 0.007, ink: y < 0.6 ? 'rgba(236,220,176,' + 0.14 * p + ')' : p > 0.5 ? 'rgba(236,210,150,0.2)' : 'rgba(16,30,36,0.3)' }));
    pen.fillStyle = '#1A120E'; pen.beginPath(); pen.moveTo(w * 0.26, h * 0.55); pen.quadraticCurveTo(w * 0.5, h * 0.64, w * 0.76, h * 0.52); pen.lineTo(w * 0.7, h * 0.68); pen.lineTo(w * 0.32, h * 0.68); pen.fill();
    for (const [x, tall] of [[0.36, 0.38], [0.5, 0.48], [0.63, 0.36]]) { pen.fillStyle = '#1A120E'; pen.fillRect(x * w, h * (0.58 - tall), w * 0.006, h * tall); for (let s = 0; s < 3; s += 1) { const y = 0.54 - (tall * s) / 3; const d = 0.062 - 0.013 * s; pen.fillStyle = s % 2 ? '#D8C49A' : '#C4AC80'; pen.beginPath(); pen.moveTo((x - d) * w, h * y); pen.quadraticCurveTo((x + 0.02) * w, h * (y - 0.03), (x + d) * w, h * y); pen.quadraticCurveTo((x + d + 0.012) * w, h * (y - tall / 6), (x + d * 0.85) * w, h * (y - tall / 3.6)); pen.lineTo((x - d * 0.85) * w, h * (y - tall / 3.6)); pen.fill(); } }
    blot(pen, w * 0.5, h * 0.76, w * 0.26, h * 0.08, '16,14,12', 0.7);
  },
  // A tabby on a cushion, looking at whoever looks.
  cat(pen, w, h) {
    sky(pen, w, h, [[0, '#3A1A18'], [0.6, '#5E2A20'], [1, '#2A100E']]);
    blot(pen, w * 0.4, h * 0.36, w * 0.5, h * 0.5, '196,112,62', 0.45);
    pen.fillStyle = '#28405A'; pen.beginPath(); pen.ellipse(w / 2, h * 0.9, w * 0.42, h * 0.13, 0, 0, TAU); pen.fill();
    const fur = (x, y, rx, ry) => { pen.fillStyle = '#8A6238'; pen.beginPath(); pen.ellipse(x * w, y * h, rx * w, ry * h, 0, 0, TAU); pen.fill(); };
    fur(0.5, 0.68, 0.23, 0.25); fur(0.5, 0.38, 0.17, 0.15);
    pen.fillStyle = '#8A6238';
    for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(w * (0.5 + s * 0.16), h * 0.36); pen.lineTo(w * (0.5 + s * 0.15), h * 0.17); pen.lineTo(w * (0.5 + s * 0.04), h * 0.26); pen.fill(); }
    brushed(pen, w, h, 5200, 57, (x, y, p, q) => { const body = ((x - 0.5) / 0.24) ** 2 + ((y - 0.68) / 0.26) ** 2 < 1; const head = ((x - 0.5) / 0.175) ** 2 + ((y - 0.37) / 0.155) ** 2 < 1; if (!body && !head) return null; const stripe = Math.sin((head ? x * 34 + Math.abs(x - 0.5) * 20 : y * 44 + Math.abs(x - 0.5) * 14)) > 0.35; return { a: head ? Math.atan2(y - 0.42, x - 0.5) : 1.5 + (x - 0.5) * 1.6, l: 0.028 + 0.02 * p, wide: 0.004, ink: stripe ? ink3([44, 26, 14], [92, 60, 34], q, 0.75) : ink3([140, 96, 52], [226, 178, 116], q, 0.7) }; });
    for (const s of [-1, 1]) { pen.fillStyle = '#C8C04A'; pen.beginPath(); pen.ellipse(w * (0.5 + s * 0.068), h * 0.365, w * 0.03, h * 0.025, s * 0.2, 0, TAU); pen.fill(); pen.fillStyle = '#0A0806'; pen.beginPath(); pen.ellipse(w * (0.5 + s * 0.066), h * 0.365, w * 0.008, h * 0.022, 0, 0, TAU); pen.fill(); pen.fillStyle = '#FFF8E0'; pen.beginPath(); pen.arc(w * (0.507 + s * 0.066), h * 0.357, w * 0.005, 0, TAU); pen.fill(); }
    pen.fillStyle = '#C07A68'; pen.beginPath(); pen.moveTo(w * 0.482, h * 0.415); pen.lineTo(w * 0.518, h * 0.415); pen.lineTo(w * 0.5, h * 0.435); pen.fill();
    pen.strokeStyle = 'rgba(250,240,220,0.7)'; pen.lineWidth = w * 0.003;
    for (const s of [-1, 1]) for (const d of [-0.02, 0, 0.022]) { pen.beginPath(); pen.moveTo(w * (0.5 + s * 0.05), h * (0.44 + d * 0.3)); pen.lineTo(w * (0.5 + s * 0.24), h * (0.43 + d)); pen.stroke(); }
  },
};
// The frozen sea between the waves: a floor of ice with the moon down it.
function sky2(pen, w, h) {
  const g = pen.createLinearGradient(0, h * 0.86, 0, h);
  g.addColorStop(0, 'rgba(120,176,168,0.0)'); g.addColorStop(0.25, '#5E9490'); g.addColorStop(1, '#16303E');
  pen.fillStyle = g;
  pen.fillRect(0, h * 0.86, w, h * 0.14);
  for (let k = 0; k < 130; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(220,244,226,0.3)' : 'rgba(8,26,38,0.3)'; pen.lineWidth = h * 0.003; const [x, y] = [hash(k * 2.3) * w, h * (0.9 + 0.1 * hash(k * 3.9))]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (hash(k * 5) - 0.3) * w * 0.12, y + (hash(k * 7) - 0.5) * h * 0.02); pen.stroke(); }
}

// A picture gone over with a loaded brush: every stroke takes the colour under it, a shade off, and runs along
// whatever edge it lies by, broad strokes first and small ones where there is something to see.
function* oiled(pen, w, h, seed) {
  const from = pen.getImageData?.(0, 0, w, h)?.data;
  if (!from) return;
  const tone = (x, y) => { const i = (Math.min(h - 1, Math.max(0, y | 0)) * (w | 0) + Math.min(w - 1, Math.max(0, x | 0))) * 4; return from[i] * 0.4 + from[i + 1] * 0.5 + from[i + 2] * 0.1; };
  pen.lineCap = 'round';
  for (const [many, long, wide, least] of [[LOW ? 1200 : 5600, 0.018, 0.0038, 0], [LOW ? 0 : 8000, 0.0095, 0.0019, 3]]) for (let k = 0; k < many; k += 1) {
    const [x, y] = [hash(k * 1.31 + seed) * w, hash(k * 2.17 + seed * 3) * h];
    const d = w * 0.004;
    const [gx, gy] = [tone(x + d, y) - tone(x - d, y), tone(x, y + d) - tone(x, y - d)];
    const edge = Math.hypot(gx, gy);
    if (k % 350 === 349) yield;
    if (edge < least) continue;
    const a = edge > 3 ? Math.atan2(gx, -gy) : 0.5 * Math.sin(x / w * 7 + seed) + 0.3 * Math.cos(y / h * 9);
    const i = ((y | 0) * (w | 0) + (x | 0)) * 4;
    const off = 1 + 0.22 * (hash(k * 3.7 + seed) - 0.46);
    pen.strokeStyle = 'rgba(' + [0, 1, 2].map((c) => Math.min(255, Math.round(from[i + c] * off + 5 * (hash(k * 5.3 + c) - 0.5)))).join(',') + ',0.6)';
    const l = long * w * (0.5 + hash(k * 7.1)) * (edge > 30 ? 0.55 : 1);
    pen.lineWidth = Math.max(1, wide * w * (0.6 + 0.8 * hash(k * 9.7)));
    pen.beginPath();
    pen.moveTo(x - Math.cos(a) * l * 0.5, y - Math.sin(a) * l * 0.5);
    pen.quadraticCurveTo(x - Math.sin(a) * l * 0.1, y + Math.cos(a) * l * 0.1, x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5);
    pen.stroke();
  }
}

// Old varnish over a picture: browner to its edges, finely cracked.
function aged(pen, w, h, seed) {
  pen.fillStyle = 'rgba(120,72,24,0.1)';
  pen.fillRect(0, 0, w, h);
  const age = pen.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
  age.addColorStop(0, 'rgba(60,40,10,0)');
  age.addColorStop(1, 'rgba(30,16,4,0.5)');
  pen.fillStyle = age;
  pen.fillRect(0, 0, w, h);
  pen.lineWidth = 0.7;
  for (let k = 0; k < 70; k += 1) {
    let [x, y] = [hash(k * 3.3 + seed) * w, hash(k * 4.1 + seed) * h];
    pen.strokeStyle = 'rgba(30,18,8,0.22)';
    pen.beginPath(); pen.moveTo(x, y);
    for (let j = 0; j < 5; j += 1) { x += (hash(k * 9 + j + seed) - 0.5) * w * 0.05; y += (hash(k * 7 + j * 2 + seed) - 0.5) * w * 0.05; pen.lineTo(x, y); }
    pen.stroke();
  }
}

// The plates under them, all in one drawing, one to a row.
const ROWS = HUNG.length;
export function drawPlates(pen, w, h) {
  const t = h / ROWS;
  HUNG.forEach(([, , , , , , words], k) => {
    const g = pen.createLinearGradient(0, k * t, 0, (k + 1) * t);
    g.addColorStop(0, '#E0B45C'); g.addColorStop(0.5, '#C08E3C'); g.addColorStop(1, '#8E6224');
    pen.fillStyle = g; pen.fillRect(0, k * t, w, t);
    pen.strokeStyle = '#5A3A10'; pen.lineWidth = 2; pen.strokeRect(6, k * t + 6, w - 12, t - 12);
    const [name, rest] = words.split('   ');
    pen.fillStyle = '#2E1A08'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.font = '600 ' + Math.round(t * 0.36) + 'px "Gill Sans", "Trebuchet MS", sans-serif';
    pen.fillText(name, w / 2, (k + 0.36) * t);
    pen.font = 'italic ' + Math.round(t * 0.27) + 'px Georgia, serif';
    pen.fillText(rest, w / 2, (k + 0.71) * t);
  });
}

// A drawing that is read back while it is made (oiled): kept in the page's own memory, where reading is quick.
function readable(w, h) {
  const page = document.createElement('canvas');
  page.width = w;
  page.height = h;
  const pen = page.getContext('2d', { willReadFrequently: true });
  pen.fillStyle = '#3A2A20';
  pen.fillRect(0, 0, w, h);
  const canvas = new THREE.CanvasTexture(page);
  canvas.colorSpace = THREE.SRGBColorSpace;
  return { canvas, pen };
}
// Painting takes longer than the rest of the room together, so it is done a little to a frame once somebody is
// aboard (paintOn), turn about: all of them drawn in the first few frames, then gone over, then varnished.
function* painted(canvas, pen, w, h, shows, seed) {
  PAINT[shows](pen, w, h);
  canvas.needsUpdate = true;
  yield;
  if (shows !== 'chart') yield* oiled(pen, w, h, seed);
  aged(pen, w, h, seed * 3);
  canvas.needsUpdate = true;
}
export function paintOn({ easel }) {
  const next = easel.shift();
  if (next && !next.next().done) easel.push(next);
}

function pictures(room, pile, m) {
  const gilded = [];
  const easel = [];
  HUNG.forEach(([deg, y, w, h, kind, shows], k) => {
    const place = hang(deg * DEG, y, 0.012);
    const long = kind === 'grand' ? 1280 : 576;
    const size = LOW ? 0.5 : 1;
    const [pw, ph] = w > h ? [long, Math.round((long * h) / w)] : [Math.round((long * w) / h), long];
    const [cw, ch] = [Math.round(pw * size), Math.round(ph * size)];
    const { canvas, pen } = readable(cw, ch);
    canvas.anisotropy = 8;
    easel.push(painted(canvas, pen, cw, ch, shows, k * 5 + 2));
    const material = m.painted(canvas);
    const face = kind === 'round' ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, h, 24, 1);
    const mesh = new THREE.Mesh(onto(face.translate(0, 0, 0.028), deg * DEG, y), material);   // canvas and frame are both bent to the wall
    mesh.name = 'tardis-zero-picture';
    room.add(mesh);
    const fine = { grand: 0.5, leaf: 0.5, dark: 0.62 }[kind] ?? 0.6;     // the gallery's mouldings, cut smaller
    gilded.push(onto(carved(w / fine, h / fine, kind).scale(fine, fine, fine).translate(0, 0, 0.012), deg * DEG, y));
    // Its plate on the frame's lower edge.
    const plate = new THREE.PlaneGeometry(kind === 'grand' ? 0.34 : 0.2, kind === 'grand' ? 0.05 : 0.034);
    const uv = plate.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / ROWS);
    const drop = { grand: 0.13, leaf: 0.075, dark: 0.075, plain: 0.05, ebony: 0.055, round: 0.05 }[kind];
    pile.lay(m.plates, plate, shift(place, 0, -h / 2 - drop, kind === 'grand' ? 0.1 : 0.072));
    if (kind !== 'grand') return;
    // Its own lamp: a brass trough on two arms, lit underneath.
    const top = h / 2 + 0.2;
    for (const s of [-1, 1]) pile.lay(m.brass, bar([[s * 0.3, top - 0.03, 0.02], [s * 0.3, top + 0.06, 0.07], [s * 0.3, top + 0.07, 0.17], [s * 0.3, top + 0.03, 0.22]], 0.007, 12, 7), place);
    pile.lay(m.brass, sheet(1, 9, (u, v) => { const b = -0.25 * Math.PI + v * 1.15 * Math.PI; return [(u - 0.5) * 0.84, top + 0.02 + Math.sin(b) * 0.034, 0.22 + Math.cos(b) * 0.034]; }, (u, v) => [v * 0.1, u * 0.84]), place);
    pile.lay(m.warm, new THREE.CylinderGeometry(0.013, 0.013, 0.8, 8).rotateZ(Math.PI / 2), shift(place, 0, top + 0.012, 0.216));
    for (const s of [-1, 1]) pile.lay(m.brass, turned([[0.035, 0], [0.036, 0.006], [0.022, 0.014], [0.001, 0.018]], 14).rotateZ((-s * Math.PI) / 2), shift(place, s * 0.42, top + 0.02, 0.22));
  });
  for (const g of gilded) pile.lay(m.framed, g, new THREE.Matrix4());
  return easel;
}

///////////////
// The tapestry
///////////////

// Woven for a house on the slopes of Solace: a silver-leaved tree over red grass, two suns, the citadel far
// off under its glass, inside a border of rings and leaves.
export function drawTapestry(pen, w, h, what) {
  const colour = what === 'colour';
  if (what === 'gloss') { pen.fillStyle = 'rgb(0,225,0)'; pen.fillRect(0, 0, w, h); return; }
  if (colour) {
    sky(pen, w, h, [[0, '#7A2E1C'], [0.25, '#A8481E'], [0.48, '#D08838'], [0.6, '#C46A30'], [0.62, '#7A2018'], [1, '#48100E']]);
    for (const [x, y, r] of [[0.34, 0.24, 0.085], [0.7, 0.33, 0.05]]) { blot(pen, x * w, y * h, r * w * 3, r * w * 3, '255,214,120', 0.55); pen.fillStyle = '#F2D690'; pen.beginPath(); pen.arc(x * w, y * h, r * w, 0, TAU); pen.fill(); for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.strokeStyle = '#E8B858'; pen.lineWidth = w * 0.004; pen.beginPath(); pen.moveTo(x * w + Math.cos(a) * r * w * 1.15, y * h + Math.sin(a) * r * w * 1.15); pen.lineTo(x * w + Math.cos(a) * r * w * (k % 2 ? 1.45 : 1.7), y * h + Math.sin(a) * r * w * (k % 2 ? 1.45 : 1.7)); pen.stroke(); } }
    far(pen, w, h, '#8A4A34', 0.58, 0.09, 5, 26); far(pen, w, h, '#6A2C22', 0.63, 0.06, 8, 26);
    // The citadel, small, under its dome.
    for (let k = 0; k < 9; k += 1) { const x = 0.68 + k * 0.022; const t = 0.03 + 0.075 * Math.sin(((k + 1) / 10) * Math.PI) * (0.7 + 0.5 * hash(k * 3)); pen.fillStyle = k % 2 ? '#E0B468' : '#B87E3C'; pen.beginPath(); pen.moveTo(x * w - w * 0.01, h * 0.6); pen.lineTo(x * w, h * (0.6 - t)); pen.lineTo(x * w + w * 0.01, h * 0.6); pen.fill(); }
    pen.strokeStyle = 'rgba(238,220,170,0.7)'; pen.lineWidth = w * 0.004; pen.beginPath(); pen.arc(w * 0.768, h * 0.6, w * 0.125, Math.PI, TAU); pen.stroke();
    for (let k = 0; k < 2600; k += 1) { const y = 0.63 + 0.3 * hash(k * 1.7); const x = hash(k * 2.9); pen.strokeStyle = ['#A83A20', '#7A1C14', '#C85A2C', '#5A120E', '#D88A40'][k % 5]; pen.lineWidth = w * 0.004; pen.beginPath(); pen.moveTo(x * w, y * h); pen.lineTo((x + 0.012 * (hash(k * 5) - 0.5)) * w, (y - 0.018 - 0.02 * hash(k * 7)) * h); pen.stroke(); }
    // The tree.
    pen.lineCap = 'round';
    const leaves = [];
    const limb = (x, y, a, l, t, n) => { const [x1, y1] = [x + Math.cos(a) * l, y + Math.sin(a) * l]; pen.strokeStyle = '#2C1812'; pen.lineWidth = t * w; pen.beginPath(); pen.moveTo(x * w, y * w); pen.quadraticCurveTo((x + x1) * 0.5 * w + Math.sin(a) * l * w * 0.14, (y + y1) * 0.5 * w, x1 * w, y1 * w); pen.stroke(); pen.strokeStyle = 'rgba(170,110,66,0.7)'; pen.lineWidth = t * w * 0.24; pen.stroke(); if (n < 4) leaves.push([x1, y1]); if (!n) return; for (const [d, k] of [[-0.42, 0.76], [0.36, 0.8], [0.04, 0.62]]) limb(x1, y1, a + d + 0.24 * (hash(n * 7 + d * 9 + x * 31) - 0.5), l * k, t * 0.62, n - 1); };
    limb(0.42, (0.86 * h) / w, -Math.PI / 2 - 0.05, 0.27, 0.052, 5);
    leaves.forEach(([x, y], k) => { for (let j = 0; j < 4; j += 1) { const [dx, dy, a] = [(hash(k * 3 + j) - 0.5) * 0.05, (hash(k * 5 + j) - 0.5) * 0.05, hash(k * 7 + j) * TAU]; pen.fillStyle = ['#E4E2D0', '#B8BCB0', '#F4EED8', '#8E9A94'][(k + j) % 4]; pen.beginPath(); pen.ellipse((x + dx) * w, (y + dy) * w, w * 0.012, w * 0.0055, a, 0, TAU); pen.fill(); } });
  } else { pen.fillStyle = 'rgb(128,128,128)'; pen.fillRect(0, 0, w, h); }
  // The border, and in it rings joined by leaves.
  const b = w * 0.105;
  if (colour) {
    pen.fillStyle = '#1E2C44'; pen.fillRect(0, 0, w, b); pen.fillRect(0, h - b, w, b); pen.fillRect(0, 0, b, h); pen.fillRect(w - b, 0, b, h);
    pen.strokeStyle = '#C8923E'; pen.lineWidth = w * 0.007;
    for (const d of [b * 0.12, b * 0.94]) pen.strokeRect(d, d, w - 2 * d, h - 2 * d);
    const along = [];
    for (let k = 0; k < 9; k += 1) along.push([((k + 0.5) / 9) * w, b * 0.53], [((k + 0.5) / 9) * w, h - b * 0.53]);
    for (let k = 1; k < 12; k += 1) along.push([b * 0.53, ((k + 0.5) / 13) * h], [w - b * 0.53, ((k + 0.5) / 13) * h]);
    along.forEach(([x, y], k) => { pen.strokeStyle = '#D8A850'; pen.lineWidth = w * 0.004; pen.beginPath(); pen.arc(x, y, b * 0.28, 0, TAU); pen.stroke(); pen.beginPath(); pen.arc(x + Math.cos(k * 2) * b * 0.15, y + Math.sin(k * 2) * b * 0.15, b * 0.11, 0, TAU); pen.stroke(); pen.fillStyle = k % 2 ? '#A83A20' : '#B8BCB0'; pen.beginPath(); pen.arc(x - Math.cos(k * 2) * b * 0.12, y - Math.sin(k * 2) * b * 0.12, b * 0.05, 0, TAU); pen.fill(); });
    // Wool, faded in bands by the sun of some other room.
    for (let k = 0; k < 40; k += 1) blot(pen, hash(k * 3) * w, hash(k * 7) * h, w * 0.2, w * 0.12, k % 2 ? '40,20,10' : '236,200,150', 0.12);
  }
  // The weave: threads across, each a little proud, a few pulled.
  const step = Math.max(2, w / 256);
  for (let y = 0; y < h; y += step) { pen.fillStyle = colour ? 'rgba(16,6,2,0.3)' : 'rgb(74,74,74)'; pen.fillRect(0, y, w, step * 0.42); }
  for (let y = 0, n = 0; y < h; y += step, n += 1) for (let x = (n % 2) * step; x < w; x += step * 2) { pen.fillStyle = colour ? 'rgba(255,226,180,' + (0.05 + 0.08 * hash(x * 1.3 + y)) + ')' : 'rgb(182,182,182)'; pen.fillRect(x, y + step * 0.42, step, step * 0.58); }
}

function tapestry(pile, m) {
  const { a, y, w, h } = TAPESTRY;
  const [top, foot] = [h / 2, -h / 2];
  // It hangs a hand off the wall in slack folds, deeper toward its foot, drawn up between its loops.
  const fold = (x, v) => 0.066 + (0.006 + 0.021 * v) * Math.sin(x * 9.4 + 0.7) + 0.008 * v * Math.sin(x * 23 + v * 2);
  const put = (material, geometry) => pile.lay(material, onto(geometry, a * DEG, y), new THREE.Matrix4());
  put(m.tapestry, sheet(LOW ? 20 : 60, LOW ? 8 : 24, (u, v) => { const x = (0.5 - u) * w * (1 - 0.025 * v); const sag = 0.012 * (1 - v) * Math.abs(Math.sin(u * Math.PI * 7)); return [x, top - v * h - sag, fold(x, v)]; }, (u, v) => [1 - u, 1 - v]));
  // Loops over its pole, the pole on two brackets, turned ends; tassels at its corners and a fringe along its foot.
  for (let k = 0; k <= 7; k += 1) { const x = (k / 7 - 0.5) * (w - 0.06); put(m.braid, sheet(2, LOW ? 6 : 12, (u, v) => { const b = v * TAU; return [x + (u - 0.5) * 0.045, top + 0.026 + Math.sin(b) * 0.034 * (b > Math.PI ? 1.3 : 1), 0.066 + Math.cos(b) * 0.021]; }, (u, v) => [u * 0.1, v * 0.3])); }
  put(m.wood, bar([[-w / 2 - 0.08, top + 0.03, 0.066], [0, top + 0.03, 0.066], [w / 2 + 0.08, top + 0.03, 0.066]], 0.015, 16, 12));
  for (const s of [-1, 1]) {
    put(m.gilt, turned([[0.016, 0], [0.024, 0.004], [0.026, 0.012], [0.018, 0.018], [0.03, 0.034], [0.036, 0.052], [0.03, 0.07], [0.014, 0.084], [0.018, 0.092], [0.001, 0.104]], 18).rotateZ((-s * Math.PI) / 2).translate(s * (w / 2 + 0.08), top + 0.03, 0.066));
    put(m.bronze, bar([[s * (w / 2 + 0.05), top - 0.06, 0], [s * (w / 2 + 0.05), top - 0.03, 0.05], [s * (w / 2 + 0.05), top + 0.012, 0.068]], 0.009, 8, 7));
    put(m.bronze, ringOf([[0, 0.012], [0.022, 0.01], [0.032, 0]], 16).translate(s * (w / 2 + 0.05), top - 0.06, 0));
    // A cord over the pole's end, a tassel on it.
    const x = s * (w / 2 + 0.035);
    put(m.braid, bar([[x, top + 0.05, 0.07], [x + s * 0.004, top - 0.16, 0.092], [x, top - 0.36, 0.084]], 0.0085, 14, 7, { strands: 2, twist: 9 }));
    put(m.braid, turned([[0.03, -0.15], [0.033, -0.14], [0.028, -0.08], [0.018, -0.04], [0.026, -0.024], [0.024, -0.004], [0.008, 0.012], [0.001, 0.016]], LOW ? 10 : 24, [-0.15, -0.04, 12, 0.35]).translate(x, top - 0.37, 0.084));
  }
  const n = LOW ? 6 : 24;
  for (let k = 0; k < n; k += 1) { const x = (i) => (i / n - 0.5) * w * 0.975; put(m.braid, fringe([x(k), foot + 0.004, fold(x(k), 1)], [x(k + 1), foot + 0.004, fold(x(k + 1), 1)], 0.085, LOW ? 4 : 5, k)); }
}

///////////////
// The niche
///////////////

// Let into the wall in a round-headed walnut case, two shelves in it, a lamp in its head, and what he kept.
function niche(room, pile, m) {
  const { a, y0, y1, half, deep } = NICHE;
  const h = y1 - y0;
  const place = hang(a, y0, 0.03);
  const put = (material, geometry, x = 0, y = 0, z = 0, turn = [0, 0, 0], size = 1) => pile.lay(material, geometry, place.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(size, size, size))));
  const spring = h - half + 0.03;                    // where its round head starts
  const r = half - 0.03;
  // Its lining: back boards, sides, sill and a round head.
  put(m.baize, plain(half * 2, h, -deep), 0, h / 2, 0);
  const arch = (n) => Array.from({ length: n + 1 }, (_, k) => { const b = Math.PI - (Math.PI * k) / n; return [Math.cos(b) * r, spring + Math.sin(b) * r]; });
  const line = [[-r, 0], [-r, spring * 0.5], ...arch(LOW ? 10 : 24), [r, spring * 0.5], [r, 0]];
  let run = 0;
  const frames = line.map(([x, y], k) => { const [q, s] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]]; const l = Math.hypot(s[0] - q[0], s[1] - q[1]) || 1; if (k) run += Math.hypot(x - line[k - 1][0], y - line[k - 1][1]); return { p: [x, y, 0], e: [0, 0, 1], f: [(s[1] - q[1]) / l, -(s[0] - q[0]) / l, 0], s: run }; });
  put(m.baize, strips([[-deep, 0], [-0.03, 0]], frames));
  put(m.lining, strips([[-0.03, 0], [-0.028, 0.006], [0.012, 0.006]], frames));
  put(m.lining, block(half * 2, 0.03, deep + 0.075, 0.006, 3), 0, -0.012, -deep / 2 + 0.036);
  // Its case, an ogee round the arch, reeded sides on blocks, a keystone.
  const swept = (section) => strips(section, frames.map((f) => ({ p: f.p, e: f.f.map((v) => -v), f: [0, 0, 1], s: f.s })));
  put(m.wood, swept([[-0.012, 0.01], [-0.008, 0.024], [0, 0.03], [0.01, 0.024], [0.016, 0.018], [0.062, 0.02], [0.068, 0.03], [0.08, 0.042], [0.096, 0.044], [0.106, 0.034], [0.112, 0]]));
  put(m.gilt, swept([[0.03, 0.018], [0.034, 0.025], [0.042, 0.027], [0.05, 0.025], [0.054, 0.018]]));
  // The wall's square opening behind the round head, filled with plaster-coloured board.
  const fill = new THREE.Shape([[-half - 0.02, -0.02], [half + 0.02, -0.02], [half + 0.02, h + 0.02], [-half - 0.02, h + 0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
  fill.holes.push(new THREE.Path(line.map(([x, y]) => new THREE.Vector2(x, y))));
  const board = new THREE.ShapeGeometry(fill, 1);
  put(m.wood, board, 0, 0, 0.008);
  for (const s of [-1, 1]) for (const [x, y, q] of [[0.41, h - 0.085, 0.05], [0.465, h - 0.19, 0.026], [0.31, h - 0.036, 0.024]]) { put(m.wood, ringOf([[q * 0.62, 0], [q * 0.74, 0.013], [q * 0.9, 0.013], [q, 0]], 20), s * x, y, 0.009); put(m.gilt, ringOf([[0, 0.01], [q * 0.16, 0.009], [q * 0.3, 0]], 10), s * x, y, 0.009); }
  for (const s of [-1, 1]) { put(m.wood, block(0.15, 0.1, 0.06, 0.008, s), s * (r + 0.052), -0.03, 0.02); put(m.gilt, ringOf([[0, 0.012], [0.014, 0.01], [0.024, 0]], 16), s * (r + 0.052), -0.03, 0.05); }
  put(m.wood, block(half * 2 + 0.2, 0.03, 0.09, 0.01, 5), 0, -0.09, 0.03);
  put(m.wood, block(0.12, 0.15, 0.065, 0.014, 8), 0, h + 0.035, 0.018);
  put(m.brass, ringOf([[0, 0.014], [0.012, 0.012], [0.02, 0.004], [0.03, 0.01], [0.036, 0]], 20), 0, h + 0.035, 0.051);
  const shelves = [0.46, 0.9];
  for (const y of shelves) { put(m.lining, block(r * 2, 0.022, deep - 0.03, 0.005, y * 9), 0, y - 0.011, -deep / 2 - 0.01); put(m.brass, bar([[-r, y + 0.028, -0.03], [r, y + 0.028, -0.03]], 0.0032, 1, 6)); for (const x of [-0.36, -0.12, 0.12, 0.36]) put(m.brass, turned([[0.005, 0], [0.003, 0.01], [0.003, 0.028]], 6), x, y, -0.03); }
  // The lamp up in its head.
  put(m.brass, turned([[0.06, 0], [0.062, 0.012], [0.04, 0.03], [0.012, 0.04]], 20), 0, h - 0.055, -deep / 2);
  put(m.warm, new THREE.SphereGeometry(0.04, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.6, 1), 0, h - 0.053, -deep / 2);

  // Bottom, left to right: a recorder on its rest, a great shell, books, a china cat.
  const z = -deep / 2;
  put(m.box, turned([[0.001, 0], [0.012, 0], [0.0125, 0.03], ...bead(0.0125, 0.034, 0.012), [0.0115, 0.06], [0.0105, 0.2], ...bead(0.0115, 0.205, 0.014), [0.013, 0.23], [0.014, 0.28], ...bead(0.014, 0.285, 0.01), [0.012, 0.31], [0.006, 0.34], [0.001, 0.342]], 16), -0.42, 0.055, z + 0.02, [0, 0, -Math.PI / 2 + 0.12], 0.9);
  for (let k = 0; k < 7; k += 1) put(m.ink, new THREE.SphereGeometry(0.0034, 6, 4), -0.34 + k * 0.024, 0.0815 - k * 0.0029 + 0.0, z + 0.0285);
  for (const x of [-0.37, -0.17]) put(m.brass, bar([[x, 0.004, z + 0.05], [x, 0.03, z + 0.035], [x, 0.04, z + 0.02], [x, 0.03, z + 0.005], [x, 0.004, z - 0.01]], 0.003, 10, 5));
  // A nautilus on its edge: a tube wound flat, each turn near three times the last, its mouth toward the room.
  const wound = (u, v) => { const b = u * 2.35 * TAU; const g = 0.0052 * Math.exp(b * 0.172); const c = v * TAU; const q = 0.62 * g; return [-Math.cos(b) * (g + Math.cos(c) * q), Math.sin(b) * (g + Math.cos(c) * q), Math.sin(c) * q * 1.02 * (1 + 0.012 * Math.sin(b * 16))]; };
  put(m.shell, sheet(LOW ? 50 : 100, LOW ? 7 : 13, wound, (u, v) => [u * 9, v]), 0.0, 0.094, z, [-0.12, 0.5, 0.35], 0.92);
  put(m.brass, ringOf([[0.018, 0.012], [0.024, 0.016], [0.03, 0.01], [0.034, 0]], 24).rotateX(-Math.PI / 2), 0.0, 0.004, z);
  const kept = stock('zero', 1100);
  kept.pile({ at: [0.22, 0.004, z], turn: 0.25, many: 3, loose: 0.7, frame: place, fits: (book) => book.h < 0.2 });
  put(m.china, sheet(LOW ? 14 : 28, LOW ? 10 : 20, (u, v) => { const b = u * TAU; const body = v < 0.62 ? 0.05 * Math.sin(Math.PI * (0.12 + (v / 0.62) * 0.74)) ** 0.8 : 0.031 * Math.sin(Math.PI * (0.16 + ((v - 0.62) / 0.38) * 0.84)) ** 0.7; return [Math.sin(b) * body, v * 0.17, Math.cos(b) * body * 1.1 + 0.012 * v]; }, (u, v) => [u * 0.3, v * 0.17], true), 0.38, 0.002, z + 0.01, [0, -0.4, 0]);
  for (const s of [-1, 1]) put(m.china, new THREE.ConeGeometry(0.012, 0.026, 8), 0.38 + s * 0.017, 0.178, z + 0.02, [0, 0, -s * 0.2]);
  put(m.china, bar([[0.42, 0.012, z - 0.02], [0.45, 0.014, z + 0.02], [0.43, 0.014, z + 0.055], [0.39, 0.012, z + 0.06]], 0.008, 12, 7));

  // The middle shelf: a jar with a few stars in it, three photographs in small frames, a candle end.
  const y = shelves[0];
  put(m.clear, turned([[0.001, 0.004], [0.05, 0.004], [0.058, 0.014], [0.06, 0.06], [0.058, 0.15], [0.04, 0.172], [0.038, 0.186]], 28), -0.32, y, z);
  put(m.wood, turned([[0.036, 0.18], [0.041, 0.184], [0.041, 0.2], [0.03, 0.206], [0.001, 0.207]], 18), -0.32, y, z);
  for (let k = 0; k < 26; k += 1) { const [b, d] = [hash(k * 3.1) * TAU, 0.044 * Math.sqrt(hash(k * 4.7))]; put(m.star, new THREE.OctahedronGeometry(0.0012 + 0.0026 * hash(k * 9.1), 0), -0.32 + Math.cos(b) * d, y + 0.02 + 0.13 * hash(k * 5.7), z + Math.sin(b) * d); }
  for (const [x, w, tall, turn, k] of [[-0.12, 0.1, 0.135, 0.3, 0], [0.05, 0.135, 0.105, -0.12, 1], [0.21, 0.085, 0.12, -0.35, 2]]) {
    for (const side of border(w, tall, [[0, 0.004], [0.004, 0.01], [0.012, 0.012], [0.018, 0.006], [0.018, -0.006]])) put(m.gilt, side, x, y + tall / 2 + 0.02, z + 0.01 * k, [-0.18, turn, 0]);
    const g = new THREE.PlaneGeometry(w, tall);
    for (let i = 0, uv = g.attributes.uv; i < uv.count; i += 1) uv.setX(i, (k + uv.getX(i)) / 3);
    put(m.faces, g, x, y + tall / 2 + 0.02, z + 0.01 * k + 0.003, [-0.18, turn, 0]);
    put(m.wood, block(0.012, tall * 0.9, 0.004, 0.001), x - Math.sin(turn) * 0.03, y + tall * 0.42, z + 0.01 * k - 0.03, [0.25, turn, 0]);
  }
  put(m.brass, turned([[0.001, 0], [0.045, 0], [0.05, 0.006], [0.046, 0.01], [0.02, 0.014], [0.018, 0.03], [0.022, 0.034], [0.022, 0.042], [0.014, 0.044]], 24), 0.38, y, z + 0.01);
  put(m.wax, turned([[0.013, 0.04], [0.0135, 0.07], [0.012, 0.094], [0.0145, 0.1], [0.01, 0.103], [0.001, 0.099]], 14), 0.38, y, z + 0.01);
  put(m.wax, bar([[0.392, y + 0.1, z + 0.014], [0.394, y + 0.08, z + 0.016], [0.393, y + 0.062, z + 0.015]], (t) => 0.002 + 0.0016 * t, 6, 5));
  put(m.ink, bar([[0.38, y + 0.098, z + 0.01], [0.382, y + 0.108, z + 0.011], [0.386, y + 0.113, z + 0.01]], 0.0012, 4, 4));
  // The top shelf, under the round head: a brass orrery no bigger than a hand, and a stone with a hole in it.
  const t = shelves[1];
  put(m.brass, turned([[0.001, 0], [0.04, 0], [0.043, 0.006], [0.03, 0.012], [0.008, 0.018], [0.006, 0.09]], 20), -0.06, t, z);
  put(m.gilt, new THREE.SphereGeometry(0.022, 18, 12), -0.06, t + 0.1, z);
  for (const [d, b, s, mat] of [[0.05, 0.7, 0.007, 'bronze'], [0.08, 2.6, 0.01, 'enamel'], [0.115, 4.4, 0.013, 'shell']]) { put(m.brass, ringOf([[d - 0.0014, 0], [d, 0.0016], [d + 0.0014, 0]], 40).rotateX(-Math.PI / 2), -0.06, t + 0.1, z); put(m[mat], new THREE.SphereGeometry(s, 14, 10), -0.06 + Math.cos(b) * d, t + 0.1 + s, z + Math.sin(b) * d * 0.98); }
  put(m.shell, new THREE.TorusGeometry(0.03, 0.017, 10, 22).scale(1, 1.2, 0.8), 0.17, t + 0.05, z, [-0.15, 0.4, 0.3]);
  kept.pile({ at: [-0.27, t + 0.001, z], turn: -0.2, many: 2, loose: 0.5, frame: place, fits: (book) => book.h < 0.17 });
  return { kept };
}

// Three photographs, brown with age: somebody on a cold beach, a tin dog by a fire, four people outside a chip shop.
export function drawFaces(pen, w, h) {
  const c = w / 3;
  for (let k = 0; k < 3; k += 1) {
    pen.save(); pen.translate(k * c, 0); pen.beginPath(); pen.rect(0, 0, c, h); pen.clip();
    sky(pen, c, h, [[0, '#C8A878'], [0.6, '#A8845A'], [1, '#6E5034']]);
    const dark = '#2E1C10';
    const body = (x, foot, tall, wide, hair) => {
      pen.fillStyle = dark;
      pen.beginPath(); pen.moveTo((x - wide) * c, foot * h); pen.quadraticCurveTo((x - wide * 1.1) * c, (foot - tall * 0.62) * h, (x - wide * 0.55) * c, (foot - tall * 0.8) * h); pen.lineTo((x + wide * 0.55) * c, (foot - tall * 0.8) * h); pen.quadraticCurveTo((x + wide * 1.1) * c, (foot - tall * 0.62) * h, (x + wide) * c, foot * h); pen.fill();
      pen.beginPath(); pen.ellipse(x * c, (foot - tall * 0.9) * h, wide * 0.5 * c, tall * 0.115 * h, 0, 0, TAU); pen.fill();
      if (!hair) return;
      pen.beginPath(); pen.moveTo((x - wide * 0.5) * c, (foot - tall * 0.94) * h); pen.quadraticCurveTo((x + wide * 1.5) * c, (foot - tall * 1.02) * h, (x + wide * 1.9) * c, (foot - tall * 0.78) * h); pen.quadraticCurveTo((x + wide * 0.9) * c, (foot - tall * 0.84) * h, (x + wide * 0.4) * c, (foot - tall * 0.7) * h); pen.fill();
    };
    if (k === 0) {                                  // on a cold beach, her hair blown across, looking out
      pen.fillStyle = '#8A7050'; pen.fillRect(0, h * 0.5, c, h * 0.16); pen.fillStyle = '#B69468'; pen.fillRect(0, h * 0.66, c, h * 0.34);
      for (let i = 0; i < 9; i += 1) { pen.fillStyle = 'rgba(236,216,176,0.5)'; pen.fillRect(hash(i) * c, h * (0.55 + 0.13 * hash(i * 3)), c * 0.3 * hash(i * 5), h * 0.008); }
      body(0.46, 0.94, 0.66, 0.12, true);
    }
    if (k === 1) {                                  // a tin dog on a hearthrug, the fire behind him
      blot(pen, c * 0.62, h * 0.4, c * 0.5, h * 0.42, '250,220,160', 0.75);
      pen.fillStyle = '#5E4026'; pen.fillRect(0, h * 0.8, c, h * 0.2); pen.fillStyle = dark;
      pen.beginPath(); pen.moveTo(c * 0.3, h * 0.82); pen.lineTo(c * 0.34, h * 0.52); pen.lineTo(c * 0.76, h * 0.52); pen.lineTo(c * 0.82, h * 0.82); pen.fill();
      pen.beginPath(); pen.moveTo(c * 0.13, h * 0.5); pen.lineTo(c * 0.22, h * 0.33); pen.lineTo(c * 0.42, h * 0.32); pen.lineTo(c * 0.44, h * 0.52); pen.fill();
      for (const s of [0.29, 0.37]) { pen.beginPath(); pen.ellipse(c * s, h * 0.26, c * 0.022, h * 0.06, 0, 0, TAU); pen.fill(); }
      pen.strokeStyle = dark; pen.lineWidth = c * 0.014; pen.beginPath(); pen.moveTo(c * 0.76, h * 0.54); pen.lineTo(c * 0.88, h * 0.34); pen.stroke();
    }
    if (k === 2) {                                  // a lit shop at night, four people outside it
      pen.fillStyle = '#4E3420'; pen.fillRect(0, 0, c, h); blot(pen, c * 0.5, h * 0.45, c * 0.55, h * 0.4, '250,222,160', 0.9);
      pen.fillStyle = '#EED8A4'; pen.fillRect(c * 0.18, h * 0.1, c * 0.64, h * 0.12); pen.fillStyle = dark; pen.font = '700 ' + Math.round(h * 0.1) + 'px sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText('CHIPS', c / 2, h * 0.165);
      pen.fillStyle = '#F4E2B2'; pen.fillRect(c * 0.2, h * 0.28, c * 0.6, h * 0.36); pen.fillStyle = dark; for (const s of [0.4, 0.6]) pen.fillRect(c * s, h * 0.28, c * 0.014, h * 0.36);
      [[0.25, 0.46], [0.42, 0.52], [0.6, 0.48], [0.76, 0.42]].forEach(([x, tall], i) => body(x, 0.96, tall, 0.062, i === 1));
    }
    pen.restore();
  }
  if (pen.canvas && globalThis.document?.createElementNS) { const [sw, sh] = [Math.round(w / 6), Math.round(h / 6)]; const small = canvasTex(sw, sh, (p) => { p.imageSmoothingQuality = 'high'; p.drawImage(pen.canvas, 0, 0, sw, sh); }).image; pen.imageSmoothingQuality = 'high'; pen.globalAlpha = 0.85; pen.drawImage(small, 0, 0, w, h); pen.globalAlpha = 1; }
  for (let k = 0; k < 400; k += 1) { pen.fillStyle = k % 2 ? 'rgba(50,26,8,0.12)' : 'rgba(255,240,200,0.1)'; pen.fillRect(hash(k * 1.7) * w, hash(k * 2.3) * h, 2, 2); }
}

// The nautilus's own bands, brown over cream.
export function drawShell(pen, w, h) {
  pen.fillStyle = '#EAD8BC';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k += 1) { const x = ((k + 0.4 * hash(k)) / 26) * w; pen.fillStyle = 'rgba(150,72,30,' + (0.5 + 0.4 * hash(k * 3)) + ')'; pen.beginPath(); pen.moveTo(x, h * 0.62); pen.quadraticCurveTo(x + w * 0.012, h, x + w * 0.004, h * 1.02); pen.lineTo(x + w * 0.022, h * 1.02); pen.quadraticCurveTo(x + w * 0.022, h * 0.8, x + w * 0.012, h * 0.6); pen.fill(); pen.beginPath(); pen.moveTo(x, h * 0.38); pen.quadraticCurveTo(x + w * 0.012, 0, x + w * 0.004, -2); pen.lineTo(x + w * 0.022, -2); pen.quadraticCurveTo(x + w * 0.022, h * 0.2, x + w * 0.012, h * 0.4); pen.fill(); }
}

///////////////
// The astrolabe
///////////////

// Its plate: the sky's own circles cut in the brass, degrees and script about its edge.
export function drawDial(pen, w, h, what) {
  const c = w / 2;
  pen.fillStyle = what === 'colour' ? '#1C2C4C' : what === 'gloss' ? 'rgb(0,90,20)' : 'rgb(150,150,150)';
  pen.fillRect(0, 0, w, h);
  if (what === 'colour') for (let k = 0; k < 160; k += 1) blot(pen, hash(k * 1.7) * w, hash(k * 2.9) * h, w * 0.1, w * 0.07, k % 3 ? '8,12,26' : '70,104,150', 0.16);
  const cut = what === 'colour' ? '#D8A850' : what === 'gloss' ? 'rgb(0,90,210)' : 'rgb(210,210,210)';
  pen.strokeStyle = pen.fillStyle = cut;
  const ring = (x, y, r, t) => { pen.lineWidth = t; pen.beginPath(); pen.arc(c + x * c, c + y * c, r * c, 0, TAU); pen.stroke(); };
  for (const [r, t] of [[0.985, 3], [0.9, 2], [0.8, 3], [0.55, 2], [0.36, 2]]) ring(0, 0, r, t);
  for (let k = 0; k < 360; k += 2) { const a = k * DEG; const l = k % 30 ? (k % 10 ? 0.03 : 0.055) : 0.085; pen.lineWidth = k % 10 ? 1.2 : 2.2; pen.beginPath(); pen.moveTo(c + Math.cos(a) * c * 0.985, c + Math.sin(a) * c * 0.985); pen.lineTo(c + Math.cos(a) * c * (0.985 - l), c + Math.sin(a) * c * (0.985 - l)); pen.stroke(); }
  pen.save(); pen.beginPath(); pen.arc(c, c, c * 0.8, 0, TAU); pen.clip();
  for (let k = 0; k < 10; k += 1) ring(0, -0.24 - k * 0.012, 0.09 + k * 0.075, 1.6);
  for (let k = 0; k < 9; k += 1) { const a = (k / 9) * Math.PI - Math.PI / 2; ring(Math.tan(a * 0.62) * 0.7, -0.24, Math.hypot(Math.tan(a * 0.62) * 0.7, 0.5), 1.1); }
  pen.restore();
  for (let k = 0; k < 12; k += 1) { const a = ((k + 0.5) / 12) * TAU; if (what !== 'gloss') gallifreyan(pen, c + Math.cos(a) * c * 0.85, c + Math.sin(a) * c * 0.85, c * 0.036, cut, k + 3); }
}

function astrolabe(room, pile, m) {
  const { a, y, r } = DIAL;
  const place = hang(a * DEG, y, 0.034);
  const put = (material, geometry, ...where) => pile.lay(material, geometry, where.length ? shift(place, ...where) : place);
  const n = LOW ? 28 : 80;
  const face = new THREE.CircleGeometry(r * 0.94, n);
  put(m.dial, face, 0, 0, 0.026);
  put(m.brass, ringOf([[r * 0.925, 0.026], [r * 0.93, 0.05], [r * 0.945, 0.058], [r * 0.96, 0.052], [r * 1.02, 0.054], [r * 1.035, 0.064], [r * 1.055, 0.064], [r * 1.07, 0.05], [r * 1.075, 0]], n));
  put(m.bronze, gadroons(r * 0.962, r * 1.02, 0.05, 0.01, 72));
  // Its throne, a pierced crest, and the ring it hangs by from a great hook.
  for (const s of [-1, 1]) { put(m.brass, bar([[s * 0.2, r * 1.04, 0.03], [s * 0.16, r * 1.16, 0.032], [s * 0.06, r * 1.15, 0.034], [s * 0.07, r * 1.24, 0.034], [0, r * 1.3, 0.036]], 0.011, LOW ? 10 : 24, 8)); put(m.brass, ringOf([[0.022, 0.024], [0.027, 0.034], [0.034, 0.034], [0.04, 0.024]], 18), s * 0.1, r * 1.1, 0); }
  put(m.brass, new THREE.TorusGeometry(0.045, 0.008, 8, 30), 0, r * 1.3 + 0.042, 0.038);
  put(m.bronze, bar([[0, r * 1.3 + 0.13, 0], [0, r * 1.3 + 0.12, 0.045], [0, r * 1.3 + 0.08, 0.058], [0, r * 1.3 + 0.074, 0.034]], 0.009, 12, 8));
  put(m.bronze, ringOf([[0, 0.016], [0.02, 0.014], [0.034, 0.004], [0.04, 0]], 20), 0, r * 1.3 + 0.13, 0);
  // What turns: the rete, an openwork of rings with a flame at each star; and over it the rule.
  const group = (make, z) => { const g = new THREE.Group(); g.matrixAutoUpdate = false; const own = crew(g); make(own); own.done(); g.userData.base = shift(place, 0, 0, z); g.matrix.copy(g.userData.base); room.add(g); return g; };
  const flat = (q, t, z = 0.008) => [[q - t, 0], [q - t * 0.8, z], [q + t * 0.8, z], [q + t, 0]];
  const rete = group((own) => {
    own.put(m.gilt, ringOf(flat(r * 0.79, 0.011), n));
    own.put(m.gilt, ringOf(flat(r * 0.42, 0.011), n), [0, r * 0.3, 0]);
    own.put(m.gilt, ringOf(flat(r * 0.27, 0.006), 40), [0, r * 0.3, 0]);
    own.put(m.gilt, ringOf(flat(r * 0.12, 0.008), 30));
    for (const b of [0.2, Math.PI - 0.2, -Math.PI / 2, -0.7, Math.PI + 0.7]) own.put(m.gilt, block(r * 0.68, 0.011, 0.008, 0.002), [Math.cos(b) * r * 0.45, Math.sin(b) * r * 0.45, 0.004], [0, 0, b]);
    for (let k = 0; k < (LOW ? 9 : 19); k += 1) {
      const [b, d] = [hash(k * 3.9) * TAU, r * (0.24 + 0.5 * hash(k * 6.1))];
      const [x, y2, spin] = [Math.cos(b) * d, Math.sin(b) * d, b * 2.1];
      own.put(m.gilt, new THREE.ConeGeometry(0.0085, 0.062, 4).scale(1, 1, 0.5).translate(0, 0.031, 0), [x, y2, 0.004], [0, 0, spin]);
      own.put(m.gilt, ringOf([[0, 0.012], [0.006, 0.011], [0.013, 0.004], [0.015, 0]], 10), [x, y2, 0]);
    }
  }, 0.031);
  const rule = group((own) => {
    own.put(m.brass, block(r * 1.76, 0.024, 0.006, 0.002), [0, 0, 0.003]);
    for (const s of [-1, 1]) { own.put(m.brass, new THREE.ConeGeometry(0.012, 0.05, 10).rotateZ((-s * Math.PI) / 2), [s * r * 0.9, 0, 0.004]); own.put(m.brass, block(0.006, 0.034, 0.024, 0.002), [s * r * 0.6, 0, 0.014]); }
    own.put(m.gilt, ringOf([[0, 0.022], [0.012, 0.021], [0.02, 0.014], [0.034, 0.012], [0.038, 0.006], [0.04, 0]], 24));
  }, 0.043);
  return { rete, rule };
}

// Give the plaster the shape of what is modelled in it: more of the wall's light where a face turns up toward it, less under.
export function relieved(materials) {
  for (const material of materials) {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey;
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', (c) => c + VARY).replace('#include <project_vertex>', (c) => c + '\nvOnWall = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', (c) => c + VARY).replace('#include <aomap_fragment>', (c) => c + '\n{ vec3 inward = normalize(vec3(' + CX.toFixed(3) + ' - vOnWall.x, 0.0, ' + CZ.toFixed(3) + ' - vOnWall.z)); vec3 side = vec3(inward.z, 0.0, -inward.x); vec3 way = inverseTransformDirection(normalize(vNormal), viewMatrix); reflectedLight.indirectDiffuse *= clamp(1.0 + 1.05 * dot(way - inward, normalize(inward * 0.6 + vec3(0.0, 0.7, 0.0) + side * 0.4)), 0.5, 1.8); }');
    };
    material.customProgramCacheKey = () => key.call(material) + '-relieved';
  }
}

///////////////
// The wall
///////////////

// The plaster of the round wall, facing in: open at the niche, and below "lintel" at the door. Its texture in
// metres, and once round and up for the light laid on it.
function plaster(parent, material, { gap, cove }) {
  const bearings = new Set([gap, TAU - gap, NICHE.a - NICHE.half / R, NICHE.a + NICHE.half / R]);
  for (let k = 0; k <= 90; k += 1) { const a = (k / 90) * TAU; if ([...bearings].every((b) => Math.abs(b - a) > 0.02)) bearings.add(a); }
  const around = [...bearings].sort((p, q) => p - q);
  const heights = [0, 0.95, NICHE.y0, NICHE.y1, 3.2, cove, WALL];
  const [position, normal, uv, once, index] = [[], [], [], [], []];
  for (const h of heights) for (const a of around) {
    position.push(...at(a, R, LEVEL + h));
    normal.push(-Math.sin(a), 0, -Math.cos(a));
    uv.push(-a * R, h);
    once.push(a / TAU, h / WALL);
  }
  const n = around.length;
  for (let i = 0; i < heights.length - 1; i += 1) for (let k = 0; k < n - 1; k += 1) {
    const a = (around[k] + around[k + 1]) / 2;
    if (heights[i] < cove && Math.min(a, TAU - a) < gap) continue;
    if (heights[i] >= NICHE.y0 && heights[i + 1] <= NICHE.y1 && Math.abs(a - NICHE.a) < NICHE.half / R) continue;
    const p = i * n + k;
    index.push(p, p + n, p + 1, p + 1, p + n, p + n + 1);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['uv1', once, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// Build it all into the room. "mats" the wall's materials (zero.js), "gap" half the bearing the flat wall
// round the door takes, "cove" how high it goes, "vault(t)" the dome's [radius, height] t radians up from its
// foot. Returns the plaster, what turns, and the pictures
// still to be painted.
export function walls(room, mats, how) {
  const pile = crew(room);
  const bays = sixths(room);
  const stucco = stuccoed(room, mats.plaster);
  const once = { put() {} };                         // the plaster is modelled once
  const drum = plaster(room, mats.plaster, how);
  for (const lite of LOW ? [false] : [false, true]) {
    making.lite = lite;
    const into = lite ? once : stucco;
    ALL.forEach((one, k) => lampAt(bays, into, mats, one, k));
    dado(bays, into, mats);
    crowned(bays, into, mats);
    growths(bays, mats, how.vault);
  }
  making.lite = false;
  const easel = pictures(room, pile, mats);
  tapestry(pile, mats);
  const { kept } = niche(room, pile, mats);
  const { rete, rule } = astrolabe(room, pile, mats);
  pile.done();
  bays.done();
  stucco.done();
  return { drum, kept, rete, rule, easel, sets: bays.sets };
}
const TURN = new THREE.Matrix4();
export function turnDial(t, { rete, rule }) {
  for (const [one, a] of [[rete, -t * 0.021], [rule, 0.6 + 0.32 * Math.sin(t * 0.017)]]) { one.matrix.copy(one.userData.base).multiply(TURN.makeRotationZ(a)); one.matrixWorldNeedsUpdate = true; }
}
