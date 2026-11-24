// The Ranger's own materials and the fittings more than one file of its inside uses: the loft
// that builds the faceted hull and the cabin's inner shell from the sections in plan.js, the
// quilted top and the black heat tiles, the window band seen from inside, the crew seats, the
// toggles, the lamps and the panel faces. Every file in this folder may use these; none changes
// them.
import { THREE, std, basic, box, cyl, text, canvasTex } from '../../../storyboard/rig.js';
import { slab } from '../../../storyboard/shipkit.js';
import { SECTIONS, TILE, GLASS, HATCH, FLOOR, sec } from './plan.js';

export { sec };

///////////////
// Colours
///////////////

// The hull: white over black heat tiles, as the Endurance's berthed Rangers have it.
export const PAINT = { hull: '#E6E8EA', plate: '#B4B9C0', dark: '#26292E', rough: 0.6 };
export const ACCENT = '#3A3F47';

export const PAL = {
  tiles: '#3A3D43',                                 // the belly's heat tiles
  seam: '#4E4E4E',                                  // the gaps between them
  stitch: '#D6D0C2',                                // the quilt's stitch lines, a warmer white
  black: '#15171A',                                 // the window band's surround and the hull's seams
  wall: '#D2D5D8',                                  // the cabin's padded white wall panels
  console: '#7D8289',                               // consoles and panel faces
  edge: '#43474D',                                  // a panel's plate edges
  deep: '#50555C',                                  // deep structure
  trim: '#2F3338',                                  // trim and frames
  floor: '#3B3F45',                                 // the non-slip floor
  cushion: '#A4AAB1',                               // seat cushions, mid-grey fabric
  shell: '#6B7179',                                 // the seats' moulded back shells
  strap: '#2B3644',                                 // harness webbing, dark blue-grey
  buckle: '#D7DADD',                                // and its buckles
  frame: '#C3C7CC',                                 // aluminium seat frames
  surround: '#1E2125',                              // the window surround inside
  gasket: '#0E0F11',                                // the rubber round each pane
  pane: '#B8D4E4',                                  // the glass
  tars: '#5F656D',                                  // TARS's gunmetal slabs
  joint: '#141619',                                 // and the joints between them
  bag: '#E4E1D8',                                   // white stowage bags and soft goods
  hazard: '#E8B21C',                                // hazard yellow
  fire: '#C8261C',                                  // the fire extinguisher's red
  green: '#6DFFA8',
  amber: '#FFB627',
  red: '#FF3B30',
  white: '#E6EEF8',
  screen: '#7CFFB0',                                // green screen type
  screenBack: '#07110C',
  ink: '#EDEDE6',                                   // stencils on the panels
  hullInk: '#1A1C20',                               // and on the hull
};

export const FACE = '"Helvetica Neue", "Arial Narrow", Arial, sans-serif';

export const lit = (color) => basic(color, { fog: false });

// The materials of the inside, made fresh for each room so each can be thrown away with it.
export function mats() {
  const floor = std(PAL.floor, { rough: 0.95 });
  floor.map = grid();
  const wall = std(PAL.wall, { rough: 0.9 });
  wall.map = padding();
  const cushion = std(PAL.cushion, { rough: 0.95, flat: false });
  cushion.map = fabric();
  const sheen = studio();
  const frame = std(PAL.frame, { rough: 0.3, metal: 0.8 });
  frame.envMap = sheen;
  return {
    wall,
    console: std(PAL.console, { rough: 0.8 }),
    edge: std(PAL.edge, { rough: 0.8 }),
    deep: std(PAL.deep, { rough: 0.85 }),
    trim: std(PAL.trim, { rough: 0.7 }),
    floor,
    cushion,
    shell: std(PAL.shell, { rough: 0.55 }),
    strap: std(PAL.strap, { rough: 0.9 }),
    buckle: Object.assign(std(PAL.buckle, { rough: 0.25, metal: 0.9 }), { envMap: sheen }),
    frame,
    surround: std(PAL.surround, { rough: 0.75 }),
    gasket: std(PAL.gasket, { rough: 0.95 }),
    pane: basic(PAL.pane, { opacity: 0.1, fog: false }),
    joint: std(PAL.joint, { rough: 0.7 }),
    bag: std(PAL.bag, { rough: 0.95 }),
    hazard: std(PAL.hazard, { rough: 0.6 }),
    fire: std(PAL.fire, { rough: 0.35 }),
    sheen,
  };
}

// A studio's light as a metal sees it: a bright strip lamp overhead, a cool window ahead, the
// pale cabin round it and a dark floor. Metals take it as their environment so they catch light.
export function studio() {
  const map = canvasTex(256, 128, (pen, w, h) => {
    const sky = pen.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#F4F6F8');
    sky.addColorStop(0.3, '#9AA2AA');
    sky.addColorStop(0.5, '#6E767E');
    sky.addColorStop(0.62, '#2A2E33');
    sky.addColorStop(1, '#0C0D0F');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, h * 0.08, w, h * 0.06);
    for (const x of [0.1, 0.42, 0.74]) {
      pen.fillStyle = 'rgba(220, 234, 248, 0.9)';
      pen.fillRect(w * x, h * 0.28, w * 0.12, h * 0.16);
    }
  });
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

// The padded lining of the cabin's walls and roof: white quilted panels about 0.6 m across, each
// sewn into four soft cushions, a seam between panels and a snap at each corner. One sheet
// covers TILE metres.
export function padding() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    const cells = 4;
    const cell = w / cells;
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < cells * 2; i += 1) {
      for (let j = 0; j < cells * 2; j += 1) {
        const s = cell / 2;
        const [x, y] = [i * s, j * s];
        const g = pen.createRadialGradient(x + s * 0.45, y + s * 0.4, s * 0.05, x + s / 2, y + s / 2, s * 0.78);
        const edge = 198 - ((i * 3 + j * 5) % 3) * 5;
        g.addColorStop(0, 'rgb(255,255,255)');
        g.addColorStop(1, `rgb(${edge},${edge},${edge + 2})`);
        pen.fillStyle = g;
        pen.fillRect(x, y, s, s);
      }
    }
    pen.strokeStyle = '#B5B5B0';
    pen.lineWidth = 1;
    pen.setLineDash?.([3, 2]);
    for (let i = 0; i <= cells * 2; i += 1) {
      pen.beginPath();
      pen.moveTo((i * cell) / 2, 0);
      pen.lineTo((i * cell) / 2, h);
      pen.moveTo(0, (i * cell) / 2);
      pen.lineTo(w, (i * cell) / 2);
      pen.stroke();
    }
    pen.setLineDash?.([]);
    pen.strokeStyle = '#8E8E8A';
    pen.lineWidth = 3;
    for (let i = 0; i <= cells; i += 1) {
      pen.beginPath();
      pen.moveTo(i * cell, 0);
      pen.lineTo(i * cell, h);
      pen.moveTo(0, i * cell);
      pen.lineTo(w, i * cell);
      pen.stroke();
    }
    pen.fillStyle = '#6E6E6E';
    for (let i = 0; i <= cells; i += 1) {
      for (let j = 0; j <= cells; j += 1) {
        pen.beginPath();
        pen.arc(i * cell, j * cell, 3, 0, Math.PI * 2);
        pen.fill();
      }
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

// A seat's fabric: one pad of it, a piped edge, three sewn channels down it and a fine weave.
export function fabric() {
  return canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = '#E2E4E6';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i += 1) {
      const g = pen.createLinearGradient(i * (w / 4), 0, (i + 1) * (w / 4), 0);
      g.addColorStop(0, '#B4B8BC');
      g.addColorStop(0.5, '#F2F3F4');
      g.addColorStop(1, '#B4B8BC');
      pen.fillStyle = g;
      pen.fillRect(i * (w / 4), 6, w / 4, h - 12);
    }
    pen.fillStyle = 'rgba(0, 0, 0, 0.05)';
    for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
    pen.strokeStyle = '#6E7277';
    pen.lineWidth = 6;
    pen.strokeRect(3, 3, w - 6, h - 6);
  });
}

// Everything under `from`, gathered by material into one mesh each and put in `into`, so a fitting
// of many pieces draws in a few calls. `from` is taken out of the scene.
export function gather(from, into) {
  into.updateMatrixWorld(true);
  from.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(into.matrixWorld).invert();
  const lots = new Map();
  from.traverse((child) => {
    if (!child.isMesh || child.isInstancedMesh) return;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, child.matrixWorld));
    if (!lots.has(child.material)) lots.set(child.material, []);
    lots.get(child.material).push(geometry);
  });
  from.removeFromParent();
  const made = [];
  for (const [material, list] of lots) {
    const mesh = new THREE.Mesh(joined(list), material);
    into.add(mesh);
    made.push(mesh);
  }
  return made;
}
// A group's own pieces merged by material in place, for a part that moves as one.
export function compact(group) {
  const temp = new THREE.Group();
  for (const child of group.children.slice()) temp.add(child);
  group.add(temp);
  return gather(temp, group);
}
function joined(list) {
  const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let at = 0;
  for (const g of list) {
    position.set(g.attributes.position.array, at * 3);
    normal.set(g.attributes.normal.array, at * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
    at += g.attributes.position.count;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  return geometry;
}

// The non-slip floor's fine grid.
function grid() {
  const map = canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#B8B8B8';
    pen.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      pen.beginPath();
      pen.moveTo(i * 16, 0);
      pen.lineTo(i * 16, h);
      pen.moveTo(0, i * 16);
      pen.lineTo(w, i * 16);
      pen.stroke();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  return map;
}

///////////////
// The loft
///////////////

// The eight corners of a section, going round: top, shoulder, chine and belly on the +x side,
// then the same back up the -x side. `d` shrinks it inward, for the cabin's inner shell.
export function ring(s, d = 0) {
  const [, tw, yt, sw, ys, w, yc, bw, yb] = s;
  const half = [[tw - d * 0.7, yt - d], [sw - d, ys - d * 0.8], [w - d, yc], [bw - d * 0.8, yb + d]];
  return [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
}

export function point(z, i, d = 0) {
  return [...ring(sec(z), d)[i], z];
}

// The z of every ring a loft passes through between `from` and `to`, nose first: each section,
// and enough between them that no band is more than `step` metres long and twists little.
export function rings(from, to, step = 1) {
  const marks = [from, ...SECTIONS.map((s) => s[0]).filter((z) => z < from && z > to), to];
  const list = [from];
  for (let i = 1; i < marks.length; i += 1) {
    const count = Math.max(1, Math.ceil((marks[i - 1] - marks[i]) / step));
    for (let j = 1; j <= count; j += 1) list.push(marks[i - 1] + (marks[i] - marks[i - 1]) * (j / count));
  }
  return list;
}

// One triangle into a set, turned so its face looks along `want`.
export function tri(sets, key, material, a, b, c, want, uv) {
  const e1 = a.map((v, j) => b[j] - v);
  const e2 = a.map((v, j) => c[j] - v);
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const order = n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0 ? [a, c, b] : [a, b, c];
  if (!sets.has(key)) sets.set(key, { material, points: [], uvs: [] });
  const set = sets.get(key);
  for (const p of order) {
    set.points.push(...p);
    set.uvs.push(...uv(p));
  }
}

// Each set of triangles made into one mesh; the meshes are returned.
export function meshes(parent, sets, shadow) {
  const made = [];
  for (const { material, points, uvs } of sets.values()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    parent.add(mesh);
    made.push(mesh);
  }
  return made;
}

export const flatUv = (p) => [p[0] / TILE, p[2] / TILE];
export const sideUv = (p) => [p[1] / TILE, p[2] / TILE];
export const capUv = (p) => [p[0] / TILE, p[1] / TILE];
const bandUv = (k) => (k === 1 || k === 2 || k === 4 || k === 5 ? sideUv : flatUv);

// Whether a band of the loft between za and zb is glass: the window band's top, roof and the
// roof facets either side, between the two sections of GLASS.
export const glazed = (za, zb, k) => (za + zb) / 2 < GLASS[0] && (za + zb) / 2 > GLASS[1] && (k === 7 || k === 0 || k === 6);
// Whether it is the side hatch's opening: the +x side facet and the roof facet above it, which
// are built again round the opening.
export const hatched = (za, zb, k) => (za + zb) / 2 < HATCH.fore && (za + zb) / 2 > HATCH.aft && (k === 0 || k === 1);

// A hull lofted through rings at the given z: each band between two rings is a strip of flat
// facets, one mesh for each of the eight bands so that no one mesh wraps round the eye.
// `pick(k)` gives band k its material (none leaves it out), `skip` leaves out single pieces,
// `inward` turns the faces to be seen from inside.
export function loft(parent, zs, pick, { shrink = 0, inward = false, skip = () => false, caps = {}, shadow = true } = {}) {
  const sets = new Map();
  for (let r = 0; r < zs.length - 1; r += 1) {
    const [za, zb] = [zs[r], zs[r + 1]];
    const A = ring(sec(za), shrink);
    const B = ring(sec(zb), shrink);
    const axis = [0, (A[0][1] + A[3][1] + B[0][1] + B[3][1]) / 4, (za + zb) / 2];
    for (let k = 0; k < 8; k += 1) {
      const material = pick(k);
      if (!material || skip(za, zb, k)) continue;
      const n = (k + 1) % 8;
      const q = [[...A[k], za], [...A[n], za], [...B[n], zb], [...B[k], zb]];
      const centre = q.reduce((sum, p) => sum.map((v, j) => v + p[j] / 4), [0, 0, 0]);
      const out = centre.map((v, j) => (v - axis[j]) * (inward ? -1 : 1));
      const uv = bandUv(k);
      if (k >= 4) {                                 // the -x side split along the mirrored diagonal
        tri(sets, k, material, q[0], q[1], q[3], out, uv);
        tri(sets, k, material, q[1], q[2], q[3], out, uv);
      } else {
        tri(sets, k, material, q[0], q[1], q[2], out, uv);
        tri(sets, k, material, q[0], q[2], q[3], out, uv);
      }
    }
  }
  for (const [end, z, way] of [['front', zs[0], 1], ['back', zs[zs.length - 1], -1]]) {
    if (!caps[end]) continue;
    const R = ring(sec(z), shrink).map(([x, y]) => [x, y, z]);
    for (let k = 1; k < 7; k += 1) tri(sets, end, caps[end], R[0], R[k], R[k + 1], [0, 0, way * (inward ? -1 : 1)], capUv);
  }
  return meshes(parent, sets, shadow);
}

// A point on band a-b of the hull at z, `u` of the way from corner a to corner b, lifted
// `lift` off the surface; with the surface's outward normal and its direction from a to b.
export function surf(z, a, b, u, lift = 0, d = 0) {
  const on = (zz) => {
    const A = point(zz, a, d);
    const B = point(zz, b, d);
    return new THREE.Vector3(...A.map((v, j) => v + (B[j] - v) * u));
  };
  const at = on(z);
  const across = new THREE.Vector3(...point(z, b, d)).sub(new THREE.Vector3(...point(z, a, d))).normalize();
  const along = on(z + 0.02).sub(on(z - 0.02)).normalize();
  const n = new THREE.Vector3().crossVectors(across, along).normalize();
  const s = sec(z);
  if (n.dot(at.clone().sub(new THREE.Vector3(0, (s[2] + s[8]) / 2, z))) < 0) n.negate();
  return { at: at.addScaledVector(n, lift), n, across };
}

// A flat four-cornered piece laid on band a-b: corners given as [z, u]. Seen from outside, or
// from inside with facing -1. Returns its mesh.
export function patch(parent, a, b, corners, lift, material, { facing = 1, d = 0, shadow = false, uv = flatUv } = {}) {
  const p = corners.map(([z, u]) => surf(z, a, b, u, lift, d).at.toArray());
  const mid = corners.reduce((sum, c) => [sum[0] + c[0] / 4, sum[1] + c[1] / 4], [0, 0]);
  const want = surf(mid[0], a, b, mid[1], 0, d).n.multiplyScalar(facing).toArray();
  const sets = new Map();
  tri(sets, 0, material, p[0], p[1], p[2], want, uv);
  tri(sets, 0, material, p[0], p[2], p[3], want, uv);
  return meshes(parent, sets, shadow)[0];
}

// A piece of band a-b (by default the +x side facet, from the chine at u = 0 to the shoulder at
// u = 1) between z0 and z1: the hull's own surface, textured like the rest of it, or with `d` the
// cabin's inner shell that far in, seen from inside. Returns its mesh.
export function strip(parent, z0, z1, u0, u1, material, d = 0, a = 2, b = 1) {
  const p = [[z0, u0], [z0, u1], [z1, u1], [z1, u0]].map(([z, u]) => surf(z, a, b, u, 0, d).at.toArray());
  const want = surf((z0 + z1) / 2, a, b, (u0 + u1) / 2, 0, d).n.multiplyScalar(d ? -1 : 1).toArray();
  const k = Math.min(a, b) === 0 && Math.max(a, b) === 7 ? 7 : Math.min(a, b);
  const sets = new Map();
  tri(sets, 0, material, p[0], p[1], p[2], want, bandUv(k));
  tri(sets, 0, material, p[0], p[2], p[3], want, bandUv(k));
  return meshes(parent, sets, !d)[0];
}

// A frame lying flat on band a-b at z: x along the hull, y up the band, z out of it, or, for
// the cabin's inner shell (`d` in from the hull), z into the cabin.
export function onBand(parent, z, a, b, u, lift, d = 0) {
  const { at, n, across } = surf(z, a, b, u, d ? -lift : lift, d);
  if (d) n.negate();
  const up = across.y < 0 ? across.clone().negate() : across.clone();
  const right = new THREE.Vector3().crossVectors(up, n);
  const holder = new THREE.Group();
  holder.position.copy(at);
  holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n));
  parent.add(holder);
  return holder;
}

// A straight bar of square section from a to b.
export function bar(parent, a, b, t, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(t, t, from.distanceTo(to)), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
  parent.add(mesh);
  return mesh;
}

// How far the hatch's top runs onto the roof facet, as a share of that facet at z (band 1-0,
// u = 0 at the shoulder).
export function overU(z) {
  const facet = new THREE.Vector3(...point(z, 0)).distanceTo(new THREE.Vector3(...point(z, 1)));
  return HATCH.over / facet;
}

// How far the hatch's head runs onto the roof facet `d` in from the skin, as a share of that
// facet at z: the head is cut level through the hull's thickness, at the height of its outer
// edge, so the opening is as tall inside as out.
export function headU(z, d = SHELL) {
  const mid = (HATCH.fore + HATCH.aft) / 2;
  const high = point(mid, 1)[1] + (point(mid, 0)[1] - point(mid, 1)[1]) * overU(mid);
  const [low, top] = [point(z, 1, d)[1], point(z, 0, d)[1]];
  return (high - low) / (top - low);
}

///////////////
// The hull's skin
///////////////

// The quilted thermal blanket on the white upper hull: a patchwork of blanket sections of
// different sizes, each sewn into soft cushions about 0.3 m across that puff up toward their
// middles, the seams between sections a darker line and some sections a little greyer. One
// sheet covers TILE metres; it is also the hull's bump map, so each cushion takes the light.
const SECTIONS_OF_QUILT = [
  [0, 0, 4, 3, 0], [4, 0, 4, 2, 1], [4, 2, 2, 3, 0], [6, 2, 2, 4, 2], [0, 3, 3, 3, 0],
  [3, 3, 1, 3, 1], [4, 5, 2, 3, 0], [0, 6, 2, 2, 2], [2, 6, 2, 2, 0], [6, 6, 2, 2, 1],
];
export function quilt() {
  const map = canvasTex(512, 512, (pen, w, h) => {
    const cell = w / 8;
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
    for (const [x0, y0, cw, ch, tone] of SECTIONS_OF_QUILT) {
      const base = [255, 244, 232][tone];
      for (let i = x0; i < x0 + cw; i += 1) {
        for (let j = y0; j < y0 + ch; j += 1) {
          const [x, y] = [i * cell, j * cell];
          const g = pen.createRadialGradient(x + cell * 0.46, y + cell * 0.44, cell * 0.06, x + cell / 2, y + cell / 2, cell * 0.74);
          const edge = base - 52 - ((i * 5 + j * 3 + i * j) % 4) * 4;
          g.addColorStop(0, `rgb(${base},${base},${base})`);
          g.addColorStop(0.55, `rgb(${base - 14},${base - 14},${base - 15})`);
          g.addColorStop(1, `rgb(${edge},${edge},${edge - 2})`);
          pen.fillStyle = g;
          pen.fillRect(x, y, cell, cell);
        }
      }
      pen.strokeStyle = PAL.stitch;
      pen.lineWidth = 2;
      pen.setLineDash?.([4, 3]);
      for (let i = x0 + 1; i < x0 + cw; i += 1) {
        pen.beginPath();
        pen.moveTo(i * cell, y0 * cell);
        pen.lineTo(i * cell, (y0 + ch) * cell);
        pen.stroke();
      }
      for (let j = y0 + 1; j < y0 + ch; j += 1) {
        pen.beginPath();
        pen.moveTo(x0 * cell, j * cell);
        pen.lineTo((x0 + cw) * cell, j * cell);
        pen.stroke();
      }
      pen.setLineDash?.([]);
      pen.strokeStyle = '#8F8C84';
      pen.lineWidth = 4;
      pen.strokeRect(x0 * cell + 1, y0 * cell + 1, cw * cell - 2, ch * cell - 2);
    }
    pen.fillStyle = '#A7A296';
    for (let i = 0; i <= 8; i += 1) {
      for (let j = 0; j <= 8; j += 1) {
        pen.beginPath();
        pen.arc(i * cell, j * cell, 2.4, 0, Math.PI * 2);
        pen.fill();
      }
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

// The black heat tiles on the belly, as a shuttle's: each tile a slightly different shade, the
// gaps between them drawn in.
export function heatTiles() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    for (let i = 0; i < 8; i += 1) {
      for (let j = 0; j < 8; j += 1) {
        const v = 255 - ((i * 7 + j * 13 + i * j * 5) % 6) * 16;
        pen.fillStyle = `rgb(${v},${v},${v})`;
        pen.fillRect(i * 32, j * 32, 32, 32);
      }
    }
    pen.strokeStyle = PAL.seam;
    pen.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      pen.beginPath();
      pen.moveTo(i * 32, 0);
      pen.lineTo(i * 32, h);
      pen.moveTo(0, i * 32);
      pen.lineTo(w, i * 32);
      pen.stroke();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

// The hull's two skins from its painted materials: the quilted white top, the black belly.
export function skins(m) {
  const top = m.hull.clone();
  top.map = quilt();
  top.bumpMap = top.map;
  top.bumpScale = 2.5;
  const belly = std(PAL.tiles, { rough: 0.85 });
  belly.map = heatTiles();
  return { top, belly };
}

// Shape points from shipkit's slab are in metres, so a wing's sheet is scaled to match.
export function scaled(material) {
  const copy = material.clone();
  copy.map = material.map.clone();
  copy.map.repeat.set(1 / TILE, 1 / TILE);
  copy.map.needsUpdate = true;
  if (material.bumpMap === material.map) copy.bumpMap = copy.map;
  return copy;
}

///////////////
// The cabin's shell
///////////////

// The cabin's inner shell between z0 and z1, 0.12 m in from the hull and seen from inside: the
// side facets and the roof, with the window band left open and, with `hatch`, the side hatch's
// opening (the rest of the roof facet over it built again), and the floor at FLOOR across it.
// `caps` closes either end ({ front, back }: a material each). Returns { walls, floor }.
export const SHELL = 0.12;                          // how far in from the hull the inner shell lies
export function shell(parent, z0, z1, m, { hatch = false, caps = {}, wall = m.wall } = {}) {
  const zs = [...rings(z0, z1, 0.6), ...(hatch ? [HATCH.fore, HATCH.aft].filter((z) => z < z0 && z > z1) : [])].sort((a, b) => b - a);
  const skip = (za, zb, k) => glazed(za, zb, k) || (hatch && hatched(za, zb, k));
  const walls = loft(parent, zs, (k) => (k >= 2 && k <= 4 ? null : wall), { shrink: SHELL, inward: true, skip, caps, shadow: false });
  if (hatch) {
    const [hf, ha] = [Math.min(HATCH.fore, z0), Math.max(HATCH.aft, z1)];
    walls.push(strip(parent, hf, ha, headU((hf + ha) / 2), 1, wall, SHELL, 1, 0));
  }
  const floorAt = (z) => point(z, 2, SHELL)[0] - 0.02;
  const marks = rings(z0, z1, 1);
  const floor = slab(parent, [...marks.map((z) => [floorAt(z), z]), ...marks.slice().reverse().map((z) => [-floorAt(z), z])], 0.06, m.floor, FLOOR);
  floor.castShadow = false;
  floor.receiveShadow = false;
  return { walls, floor };
}

// The window band from inside: the frames, the dark surround round and between the panes, so
// that from the seat the windows are the hull's small angular ones (two across the front split
// by the centre post, two down each shoulder), and the clear glass, each pane a window onto
// what lies outside. Returns { panes }.
export function windows(parent, m) {
  const [fore, aft] = GLASS;
  const rim = (z, i) => point(z, i, 0.1);
  for (const z of GLASS) for (const [i, j] of [[6, 7], [7, 0], [0, 1]]) bar(parent, rim(z, i), rim(z, j), 0.08, m.trim);
  for (const i of [6, 7, 0, 1]) bar(parent, rim(fore, i), rim(aft, i), 0.08, m.trim);
  const middle = (z) => rim(z, 7).map((v, j) => (v + rim(z, 0)[j]) / 2);
  bar(parent, middle(fore), middle(aft), 0.07, m.trim);
  bar(parent, rim(11.13, 0), rim(11.06, 1), 0.06, m.trim);
  bar(parent, rim(11.13, 7), rim(11.06, 6), 0.06, m.trim);
  const panes = [[7, 0], [0, 1], [6, 7]].map(([a, b]) => {
    const pane = patch(parent, a, b, [[fore, 0], [fore, 1], [aft, 1], [aft, 0]], 0, m.pane, { facing: -1, d: 0.06 });
    pane.userData.outside = 'window';
    return pane;
  });
  const round = (a, b, pieces) => {
    for (const corners of pieces) patch(parent, a, b, corners, 0, m.surround, { facing: -1, d: 0.075 });
  };
  round(7, 0, [
    [[fore, 0], [fore, 1], [11.5, 1], [11.5, 0]],
    [[10.55, 0], [10.55, 1], [aft, 1], [aft, 0]],
    [[11.5, 0], [11.5, 0.05], [10.55, 0.07], [10.55, 0]],
    [[11.5, 0.47], [11.5, 0.53], [10.55, 0.53], [10.55, 0.47]],
    [[11.5, 0.95], [11.5, 1], [10.55, 1], [10.55, 0.93]],
  ]);
  for (const [a, b] of [[0, 1], [6, 7]]) {
    const lo = a === 0 ? 0.88 : 0.12;               // the panes' edge nearest the shoulder
    const hi = a === 0 ? 0.1 : 0.9;                 // and nearest the roof
    const [lend, hend] = a === 0 ? [1, 0] : [0, 1];
    round(a, b, [
      [[fore, lo], [fore, lend], [aft, lend], [aft, lo]],
      [[fore, hi], [fore, hend], [aft, hend], [aft, hi]],
      [[fore, lo], [fore, hi], [11.42, hi], [11.52, lo]],
      [[11.16, lo], [11.1, hi], [10.96, hi], [11.02, lo]],
      [[10.62, lo], [10.56, hi], [aft, hi], [aft, lo]],
    ]);
  }
  // A rubber gasket round each pane, and bolt heads along the frames.
  const seal = (a, b, corners) => corners.forEach(([z, u], i) => {
    const [z1, u1] = corners[(i + 1) % corners.length];
    bar(parent, surf(z, a, b, u, 0, 0.082).at.toArray(), surf(z1, a, b, u1, 0, 0.082).at.toArray(), 0.03, m.gasket);
  });
  seal(7, 0, [[11.5, 0.05], [11.5, 0.47], [10.55, 0.47], [10.55, 0.07]]);
  seal(7, 0, [[11.5, 0.53], [11.5, 0.95], [10.55, 0.93], [10.55, 0.53]]);
  for (const [a, b] of [[0, 1], [6, 7]]) {
    const lo = a === 0 ? 0.88 : 0.12;
    const hi = a === 0 ? 0.1 : 0.9;
    seal(a, b, [[11.52, lo], [11.42, hi], [11.16, hi], [11.1, lo]]);
    seal(a, b, [[11.02, lo], [10.96, hi], [10.62, hi], [10.56, lo]]);
  }
  for (const z of GLASS) {
    for (const [i, j] of [[6, 7], [7, 0], [0, 1]]) {
      const [p, q] = [point(z, i, 0.14), point(z, j, 0.14)];
      for (let k = 1; k < 8; k += 1) {
        const at = p.map((v, n) => v + (q[n] - v) * (k / 8));
        box(parent, 0.022, 0.022, 0.022, m.edge, at[0], at[1], z, false);
      }
    }
  }
  return { panes };
}

///////////////
// Fittings
///////////////

// A crew seat at `at` (on the floor, facing +z), shuttle-style: an aluminium frame on two floor
// rails, a seat pan of two padded cushions between side bolsters, a back of three padded pads in
// a moulded shell ribbed behind, a winged headrest, armrests, and a five-point harness: the lap
// belts and crotch strap with their buckle lie on the pan while it is empty, and the two
// shoulder straps hang down the back and come over the shoulders while someone sits
// (straps.position.y and .z). Its top stands under a standing eye. Returns { group, back,
// straps }; what never moves is merged by material.
export const SEAT = { pan: 0.56, back: [0.62, 1.28], head: [1.31, 1.52], lean: 0.12, wide: 0.56 };
export function crewSeat(parent, at, m) {
  const group = new THREE.Group();
  group.position.set(...at);
  parent.add(group);
  const parts = new THREE.Group();
  group.add(parts);
  const W = SEAT.wide;
  // The frame: floor rails, the pedestal's legs and cross tubes, the armrests on their posts.
  for (const side of [-1, 1]) {
    box(parts, 0.04, 0.03, 0.66, m.frame, side * 0.2, 0.015, -0.08, false);
    bar(parts, [side * 0.2, 0.03, 0.12], [side * 0.24, SEAT.pan - 0.1, 0.1], 0.035, m.frame);
    bar(parts, [side * 0.2, 0.03, -0.3], [side * 0.24, SEAT.pan - 0.1, -0.2], 0.035, m.frame);
    box(parts, 0.035, 0.1, 0.5, m.frame, side * 0.255, SEAT.pan - 0.07, -0.02, false);
    box(parts, 0.06, 0.05, 0.36, m.shell, side * (W / 2 + 0.05), SEAT.pan + 0.22, 0.0, false);
    box(parts, 0.07, 0.03, 0.34, m.cushion, side * (W / 2 + 0.05), SEAT.pan + 0.26, 0.0, false);
    bar(parts, [side * (W / 2 + 0.05), SEAT.pan - 0.06, 0.12], [side * (W / 2 + 0.05), SEAT.pan + 0.2, 0.12], 0.03, m.frame);
  }
  box(parts, 0.44, 0.03, 0.03, m.frame, 0, SEAT.pan - 0.16, 0.11, false);
  box(parts, 0.44, 0.03, 0.03, m.frame, 0, SEAT.pan - 0.16, -0.2, false);
  box(parts, W, 0.06, 0.5, m.shell, 0, SEAT.pan - 0.08, 0.0, false);                      // the pan's shell
  // The pan: two cushions, the front one sloping up a little, and the side bolsters.
  box(parts, W - 0.14, 0.075, 0.22, m.cushion, 0, SEAT.pan - 0.005, -0.12, false);
  box(parts, W - 0.14, 0.085, 0.22, m.cushion, 0, SEAT.pan + 0.005, 0.115, false).rotation.x = -0.08;
  for (const side of [-1, 1]) box(parts, 0.07, 0.12, 0.46, m.cushion, side * (W / 2 - 0.035), SEAT.pan + 0.01, 0.0, false);
  // The back, leaning back from the pan: three pads, the side bolsters, the moulded shell and its
  // ribs behind, the headrest's pad and wings.
  const back = new THREE.Group();
  back.position.set(0, SEAT.back[0], -0.25);
  back.rotation.x = -SEAT.lean;
  parts.add(back);
  const tall = SEAT.back[1] - SEAT.back[0];
  for (let i = 0; i < 3; i += 1) box(back, W - 0.16, tall / 3 - 0.02, 0.08, m.cushion, 0, tall * (i + 0.5) / 3, 0.0, false);
  for (const side of [-1, 1]) {
    const bolster = box(back, 0.08, tall, 0.13, m.cushion, side * (W / 2 - 0.04), tall / 2, 0.01, false);
    bolster.rotation.y = side * 0.25;
  }
  box(back, W + 0.02, tall + 0.04, 0.05, m.shell, 0, tall / 2, -0.065, false);
  for (let i = 1; i < 6; i += 1) box(back, W - 0.08, 0.025, 0.025, m.shell, 0, (tall * i) / 6, -0.1, false);
  for (const side of [-1, 1]) box(back, 0.03, tall, 0.03, m.frame, side * (W / 2 + 0.005), tall / 2, -0.07, false);
  const head = SEAT.head[0] - SEAT.back[0];
  const headH = SEAT.head[1] - SEAT.head[0];
  box(back, 0.04, head - tall + 0.04, 0.03, m.frame, 0, (tall + head) / 2, -0.06, false);
  box(back, 0.26, headH, 0.08, m.cushion, 0, head + headH / 2, -0.005, false);
  box(back, 0.3, headH + 0.03, 0.04, m.shell, 0, head + headH / 2, -0.06, false);
  for (const side of [-1, 1]) {
    const wing = box(back, 0.05, headH - 0.02, 0.1, m.cushion, side * 0.14, head + headH / 2, 0.02, false);
    wing.rotation.y = side * 0.5;
  }
  // The harness at rest: the lap belts across the pan to the buckle in the middle, the crotch
  // strap up to it, the buckle's round plate.
  for (const side of [-1, 1]) {
    bar(parts, [side * (W / 2 - 0.06), SEAT.pan + 0.06, -0.2], [side * 0.05, SEAT.pan + 0.05, 0.06], 0.012, m.strap);
    box(parts, 0.05, 0.012, 0.06, m.buckle, side * 0.085, SEAT.pan + 0.055, 0.05, false);
  }
  box(parts, 0.045, 0.012, 0.18, m.strap, 0, SEAT.pan + 0.048, 0.15, false).rotation.x = 0.12;
  cyl(parts, 0.04, 0.04, 0.02, m.buckle, 0, SEAT.pan + 0.062, 0.06, 12, false);
  gather(parts, group);
  // The shoulder straps, which move: down the back's front from the shoulders, each with its
  // tongue at the end.
  const straps = new THREE.Group();
  group.add(straps);
  for (const side of [-1, 1]) {
    const strap = new THREE.Group();
    strap.position.x = side * 0.11;
    straps.add(strap);
    const band = box(strap, 0.05, 0.6, 0.012, m.strap, 0, SEAT.back[0] + 0.33, -0.19, false);
    band.rotation.x = -SEAT.lean;
    box(strap, 0.05, 0.06, 0.016, m.buckle, 0, SEAT.back[0] + 0.03, -0.155, false);
  }
  return { group, back, straps };
}

// A toggle switch at (x, y, z) on a face tipped `rx` from upright: its round boss, and the bat on
// a pivot whose rotation.x throws it.
export function toggle(parent, x, y, z, rx, m) {
  const mount = new THREE.Group();
  mount.position.set(x, y, z);
  mount.rotation.x = rx;
  parent.add(mount);
  cyl(mount, 0.012, 0.012, 0.012, m.trim, 0, 0, 0.006, 8, false).rotation.x = Math.PI / 2;
  const pivot = new THREE.Group();
  pivot.position.z = 0.012;
  mount.add(pivot);
  const bat = cyl(pivot, 0.004, 0.006, 0.045, m.frame, 0, 0, 0.022, 6, false);
  bat.rotation.x = Math.PI / 2;
  pivot.rotation.x = 0.35;
  return pivot;
}

///////////////
// Panel faces
///////////////

// The width `words` take on `pen` at a letter size, with the tracking stencil() gives them.
function measure(pen, words, size) {
  pen.font = `600 ${Math.round(size)}px ${FACE}`;
  pen.letterSpacing = '1px';
  const got = pen.measureText?.(words)?.width;
  pen.letterSpacing = '0px';
  return typeof got === 'number' && Number.isFinite(got) ? got : words.length * (0.66 * size + 1);
}

// The largest letter size, up to `most`, at which `words` fit `wide` pixels on this pen.
export function fits(pen, words, wide, most) {
  let size = most;
  while (size > 6 && measure(pen, words, size) > wide) size *= 0.92;
  return size;
}

// A stencilled label on a canvas; with `wide`, no wider than that, the letters made smaller to
// fit.
export function stencil(pen, words, x, y, size, color = PAL.ink, align = 'center', wide = Infinity) {
  const fitted = Number.isFinite(wide) ? fits(pen, words, wide, size) : size;
  text(pen, words, x, y, { font: `600 ${Math.round(fitted)}px ${FACE}`, color, align, base: 'middle', track: '1px' });
}

// A plate drawn on a canvas: its tone, a lit top edge and a shadowed bottom edge, its outline and
// a screw in each corner, so a flat face reads as a plate fixed on.
export function plateOn(pen, x0, y0, x1, y1, tone, screw = 3) {
  const [l, t, r, b] = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  pen.fillStyle = tone;
  pen.fillRect(l, t, r - l, b - t);
  pen.fillStyle = 'rgba(255, 255, 255, 0.16)';
  pen.fillRect(l, t, r - l, Math.max(2, screw * 0.7));
  pen.fillStyle = 'rgba(0, 0, 0, 0.32)';
  pen.fillRect(l, b - Math.max(3, screw), r - l, Math.max(3, screw));
  pen.strokeStyle = PAL.edge;
  pen.lineWidth = Math.max(2, screw * 0.8);
  pen.strokeRect(l, t, r - l, b - t);
  pen.fillStyle = '#5A5F66';
  const k = screw * 2.4;
  for (const [x, y] of [[l + k, t + k], [r - k, t + k], [l + k, b - k], [r - k, b - k]]) {
    pen.beginPath();
    pen.arc(x, y, screw, 0, Math.PI * 2);
    pen.fill();
  }
}

// The circuit breaker panel on each shoulder of the cabin roof beside the overhead: five groups,
// each its legend over three rows of four breakers, laid out from the canvas's width.
export function drawOverhead(pen, w, h) {
  pen.fillStyle = '#767B82';
  pen.fillRect(0, 0, w, h);
  plateOn(pen, 3, 3, w - 3, h - 3, '#7D8289', h * 0.02);
  const names = ['MAIN A', 'MAIN B', 'ESS 1', 'ESS 2', 'CNTL'];
  const each = (w - 16) / names.length;
  names.forEach((name, i) => {
    const x = 8 + each * (i + 0.5);
    if (i) {
      pen.fillStyle = 'rgba(30, 33, 37, 0.5)';
      pen.fillRect(8 + each * i - 1, h * 0.1, 2, h * 0.8);
    }
    stencil(pen, name, x, h * 0.17, h * 0.1, PAL.ink, 'center', each * 0.86);
    const pitch = Math.min(each / 4.6, h * 0.17);
    const r = pitch * 0.32;
    for (let row = 0; row < 3; row += 1) {
      for (let c = 0; c < 4; c += 1) {
        const [bx, by] = [x + (c - 1.5) * pitch, h * (0.4 + row * 0.19)];
        pen.fillStyle = '#1D1F23';
        pen.beginPath();
        pen.arc(bx, by, r, 0, Math.PI * 2);
        pen.fill();
        pen.strokeStyle = '#C9CCD0';
        pen.lineWidth = Math.max(1, r * 0.25);
        pen.stroke();
        pen.fillStyle = (row * 5 + c * 3 + i) % 7 === 0 ? '#D8C890' : '#E8E8E0';
        pen.fillRect(bx - r * 0.6, by - r * 0.15, r * 1.2, r * 0.3);
      }
    }
  });
}

// One locker door's face: a raised panel with a lit edge and a shadowed one, its stencil in a
// label plate across the top, a recessed latch, two hinges and a vent.
export function lockerDoor(pen, x0, y0, x1, y1, name, tone = '#8D9299') {
  const [w, h] = [x1 - x0, y1 - y0];
  plateOn(pen, x0, y0, x1, y1, tone, Math.max(2, w * 0.025));
  pen.fillStyle = '#E2E4E2';
  pen.fillRect(x0 + w * 0.1, y0 + h * 0.07, w * 0.8, h * 0.16);
  pen.strokeStyle = '#3F4349';
  pen.lineWidth = 1.5;
  pen.strokeRect(x0 + w * 0.1, y0 + h * 0.07, w * 0.8, h * 0.16);
  stencil(pen, name, x0 + w / 2, y0 + h * 0.155, h * 0.11, '#1E2125', 'center', w * 0.74);
  pen.fillStyle = '#1A1C1F';
  pen.fillRect(x1 - w * 0.17, y0 + h * 0.45, w * 0.09, h * 0.2);
  pen.fillStyle = '#A9AEB4';
  pen.fillRect(x1 - w * 0.155, y0 + h * 0.47, w * 0.06, h * 0.16);
  pen.fillStyle = '#4A4E54';
  for (const fy of [0.32, 0.8]) pen.fillRect(x0 + 2, y0 + h * fy, w * 0.05, h * 0.08);
  pen.fillStyle = 'rgba(20, 22, 25, 0.55)';
  for (let k = 0; k < 4; k += 1) pen.fillRect(x0 + w * 0.2, y0 + h * (0.72 + k * 0.05), w * 0.46, h * 0.018);
}

// The lockers on the port side of the aft bulkhead behind the rear seats.
export function drawLockers(pen, w, h) {
  pen.fillStyle = '#5F646B';
  pen.fillRect(0, 0, w, h);
  const doors = [[0.02, 0.03, 0.32, 0.48, 'O2'], [0.35, 0.03, 0.65, 0.48, 'MED'], [0.68, 0.03, 0.98, 0.48, 'SUIT'], [0.02, 0.52, 0.48, 0.97, 'STOWAGE A'], [0.52, 0.52, 0.98, 0.97, 'STOWAGE B']];
  for (const [x0, y0, x1, y1, name] of doors) lockerDoor(pen, x0 * w, y0 * h, x1 * w, y1 * h, name);
}
