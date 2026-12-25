// What the ship's carpets are made of, for any room's light: wool with a real depth to it, the cord a
// carpet's edge is overcast with, round or straight, and the fringe it is finished with. The pile is
// not layers laid one on another but one face, at the tufts' tops, whose every point is looked down
// into: each knot a tuft of the one colour it was tied in, dark at its root, leaning as it was last
// trodden, thinner where it is worn. It costs one face however deep it is. At the lowest graphics
// level a carpet is its picture.
import { THREE, std, basic, canvasTex } from '../../../../storyboard/rig.js';
import { TAU, hash } from '../kit.js';
import { LOW } from './glowing.js';

const f3 = (value) => Number(value).toFixed(5);

// Wool (or cotton) for `material`, whose picture must be its map. `size` is how many metres of carpet one
// uv spans, across and up; `tall` the pile's height and `cell` a knot's width, in metres; `bald` how worn
// it is, 0 to 1; `silk` how light a colour, [from, to], is silk and shines, or null for none; `plush`
// how loose and shaggy its tufts are. `wear`, `shade` and `glow` are lines of GLSL of the carpet's own,
// where `rug` is the place on it in metres from its middle, x to the right and y up its picture:
// they may add to `thin` (how worn), multiply `dim` and add to `lit` (light of its own), with `uniforms`
// for what they read, `lead` for functions they call, and `tuft` a number of each knot's own.
// Put a room's own light on the material before or after; a carpet needs no normals but its face's.
export function woolly(material, { size, tall = 0.014, cell = 0.0062, bald = 0.5, silk = null, plush = 0, nap = 0.16, wear = '', shade = '', glow = '', lead = '', uniforms = {}, by = 'plain' }) {
  if (LOW || !material.map) return material;
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const { repeat } = material.map;
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    was.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms, {
      woolSize: { value: new THREE.Vector4(size[0], size[1], tall, cell) },
      woolTile: { value: new THREE.Vector2(repeat.x / size[0], repeat.y / size[1]) },
      woolHow: { value: new THREE.Vector4(bald, plush, silk ? silk[0] : 9, silk ? silk[1] : 10) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', () => '#include <common>\nuniform vec4 woolSize;\nvarying vec2 vWool;')
      .replace('#include <begin_vertex>', () => '#include <begin_vertex>\nvWool = uv * woolSize.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', () => '#include <common>' + `
      uniform vec4 woolSize;
      uniform vec2 woolTile;
      uniform vec4 woolHow;
      varying vec2 vWool;
      float woolSilk = 0.0, woolRoot = 1.0;
      vec3 woolLean = vec3(0.0), woolLit = vec3(0.0);
      float woolHash(vec2 c) { vec3 q = fract(vec3(c.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float woolNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(woolHash(i), woolHash(i + vec2(1.0, 0.0)), f.x), mix(woolHash(i + vec2(0.0, 1.0)), woolHash(i + 1.0), f.x), f.y); }
      // How high the wool stands at a place counted in knots: a tuft to each, no two as tall, its strands parted.
      float woolTall(vec2 at, float thin) {
        vec2 i = floor(at), o = fract(at) - 0.5;
        float own = woolHash(i);
        o += (vec2(own, woolHash(i + 71.0)) - 0.5) * (0.22 + 0.3 * woolHow.y);
        float strand = woolHash(floor(at * 3.0) + 13.0);
        float top = (1.0 - (0.26 + 0.2 * woolHow.y) * own - 0.2 * strand) * (1.0 - 0.6 * thin);
        return top * (1.0 - 0.62 * smoothstep(0.08, 0.62, dot(o, o) * 1.7));
      }
      ${lead}`)
      .replace('#include <map_fragment>', () => `
      {
        vec2 knots = vWool / woolSize.w, wide = fwidth(knots), rug = vWool - 0.5 * woolSize.xy;
        float fine = 1.0 - smoothstep(0.28, 0.85, max(wide.x, wide.y));
        // The carpet's own directions as the eye has them, from how its picture lies on it.
        vec3 face = normalize(vNormal), eye = normalize(vViewPosition);
        vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
        vec2 s0 = dFdx(vWool), s1 = dFdy(vWool);
        float way = sign(s0.x * s1.y - s1.x * s0.y);
        vec3 across = normalize((q0 * s1.y - q1 * s0.y) * way + 1e-9), up = normalize((q1 * s0.x - q0 * s1.x) * way + 1e-9);
        vec3 e = vec3(dot(eye, across), dot(eye, up), max(dot(eye, face), 0.02));
        float thin = woolHow.x * smoothstep(0.5, 0.86, woolNoise(vWool * 1.9 + 4.0)), dim = 1.0;
        vec3 lit = vec3(0.0);
        ${wear}
        thin = clamp(thin, 0.0, 1.0);
        vec2 at = knots;
        float high = 0.6, root = 1.0;
        if (fine > 0.004) {
          // Down the line of sight, from the tufts' tops to the first wool it meets.
          vec2 slide = -e.xy / e.z * (woolSize.z / woolSize.w);
          slide *= min(1.0, 7.0 / max(length(slide), 1e-4));
          float h = 1.0, last = 1.0, met = 0.0;
          for (int k = 0; k < 14; k += 1) {
            at = knots + slide * (1.0 - h);
            met = woolTall(at, thin);
            if (met >= h) break;
            last = h - met;
            h -= 0.0714;
          }
          float back = clamp((met - h) / max(met - h + last, 1e-4), 0.0, 1.0) * 0.0714;
          h = min(1.0, h + back);
          at = knots + slide * (1.0 - h);
          high = clamp(h, 0.0, 1.0);
          root = mix(0.3, 1.16, smoothstep(0.0, 0.82, high / (1.0 - 0.5 * thin)));
          vec2 lean = vec2(woolTall(at + vec2(0.16, 0.0), thin) - woolTall(at - vec2(0.16, 0.0), thin), woolTall(at + vec2(0.0, 0.16), thin) - woolTall(at - vec2(0.0, 0.16), thin));
          woolLean = -clamp(lean.x, -0.7, 0.7) * across - clamp(lean.y, -0.7, 0.7) * up;
          woolLean *= fine * 0.85;
        }
        vec2 knot = floor(at) + 0.5;
        float tuft = woolHash(floor(at));
        // Each knot is of one colour, the one it was tied in; further off the picture is itself.
        vec4 tied = texture2D(map, vMapUv);
        if (fine > 0.004) tied = mix(tied, textureGrad(map, vMapUv + (knot * woolSize.w - vWool) * woolTile, dFdx(vMapUv) * 0.5, dFdy(vMapUv) * 0.5), fine);
        float light0 = dot(tied.rgb, vec3(0.3, 0.59, 0.11));
        woolSilk = smoothstep(woolHow.z, woolHow.w, light0) * (1.0 - 0.6 * thin);
        // The nap: brushed one way, and other ways in patches; dark looked into, light looked along.
        float turn = 0.7 + 2.6 * (woolNoise(vWool * 1.35 + 9.0) - 0.5) + 1.5 * (woolNoise(vWool * 4.7) - 0.5);
        float along = dot(e.xy, vec2(cos(turn), sin(turn)));
        dim *= 1.0 + along * mix(${f3(nap)}, ${f3(nap * 2.4)}, woolSilk);
        dim *= mix(1.0, root * (0.88 + 0.24 * tuft), fine);
        dim *= 0.95 + 0.1 * woolNoise(vWool * vec2(0.7, 9.0));          // dye lots, a few rows to each
        ${shade}
        diffuseColor.rgb *= mix(tied.rgb, mix(tied.rgb, vec3(light0), 0.35) * 0.82 + vec3(0.021, 0.016, 0.011), 0.75 * thin) * dim;
        ${glow}
        woolRoot = dim;
        woolLit = lit * mix(1.0, root, fine);
      }`)
      .replace('#include <roughnessmap_fragment>', () => '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.46, woolSilk);')
      .replace('#include <normal_fragment_maps>', () => '#include <normal_fragment_maps>\nnormal = normalize(normal + woolLean);')
      .replace('#include <emissivemap_fragment>', () => '#include <emissivemap_fragment>\ntotalEmissiveRadiance = totalEmissiveRadiance * woolRoot + woolLit;');
  };
  material.customProgramCacheKey = () => key + ' woolly ' + by;
  return material;
}

///////////////
// Shapes. All lie with the floor at y = 0 and the tops of their tufts at `tall`.
///////////////

function shapeOf(position, normal, uv, index) {
  const shape = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  if (index) shape.setIndex(index);
  return shape;
}

// A round carpet `r` in radius, its picture square about it (so its `size` is [2r, 2r]), with a hole of
// `hole` in radius where something stands up through it.
export function roundPile(r, tall, { hole = 0, sides = 96 } = {}) {
  const shape = hole ? new THREE.RingGeometry(hole, r, sides, 1) : new THREE.CircleGeometry(r, sides);
  return shape.rotateX(-Math.PI / 2).translate(0, LOW ? tall / 2 : tall, 0);
}
// A straight one, `wide` along x by `deep` along z.
export const flatPile = (wide, deep, tall) => new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(0, LOW ? tall / 2 : tall, 0);

// The lines an edge runs along, as [x, z] with the way out from the carpet at each.
export const ringPath = (r, sides = 96) => Array.from({ length: sides + 1 }, (_, k) => { const a = (k / sides) * TAU; return { at: [Math.sin(a) * r, Math.cos(a) * r], out: [Math.sin(a), Math.cos(a)] }; });
export function squarePath(rx, rz, corner = 0.03) {
  const path = [];
  [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([sx, sz], q) => {
    for (let k = 0; k <= 3; k += 1) { const a = (q + k / 3) * (Math.PI / 2), out = [Math.sin(a), Math.cos(a)]; path.push({ at: [sx * (rx - corner) + out[0] * corner, sz * (rz - corner) + out[1] * corner], out }); }
  });
  return [...path, path[0]];
}

// The cord an edge is overcast with: a roll of wool wound close round it, `thick` through, a little
// proud of the pile. Its uv runs in metres along it, and once round its section.
export function cord(path, tall, thick = 0.017) {
  const turns = LOW ? [[1, 0], [0.7, 1], [-1, 1]] : [[0.95, 0], [1.08, 0.4], [0.76, 0.88], [0.1, 1.1], [-0.55, 0.98], [-0.9, 0.7]];
  const position = [], normal = [], uv = [], index = [];
  let run = 0;
  path.forEach(({ at, out }, i) => {
    if (i) run += Math.hypot(at[0] - path[i - 1].at[0], at[1] - path[i - 1].at[1]);
    turns.forEach(([o, y], k) => {
      const [a, b] = [turns[Math.max(0, k - 1)], turns[Math.min(turns.length - 1, k + 1)]];
      const [dx, dy] = [(b[0] - a[0]) * thick * 0.5, (b[1] - a[1]) * tall], long = Math.hypot(dx, dy) || 1;
      position.push(at[0] + out[0] * (o - 0.55) * thick * 0.5, y * tall + 0.0004, at[1] + out[1] * (o - 0.55) * thick * 0.5);
      normal.push((out[0] * dy) / long, -dx / long, (out[1] * dy) / long);
      uv.push(run, k / (turns.length - 1));
      if (i && k) { const n = turns.length, c = i * n + k; index.push(c - n - 1, c - 1, c, c - n - 1, c, c - n); }
    });
  });
  return shapeOf(position, normal, uv, index);
}
// The wool it is wound in, stitch by stitch, `colors` turn about, each for a hand's length.
export function cordWool(colors, how = {}) {
  const long = 0.16 * Math.max(1, colors.length);
  const wound = (height) => (pen, w, h) => {
    const n = Math.round(long / 0.0052);
    for (let k = -2; k < n + 2; k += 1) {
      const x = (k / n) * w, step = w / n, q = (k + n) % n, tone = 0.72 + 0.4 * hash(q * 3.7);
      const swell = pen.createLinearGradient(x, 0, x + step, 0);
      const ink = new THREE.Color(height ? '#FFFFFF' : colors[Math.floor((q / n) * colors.length) % colors.length]);
      const at = (v) => { const c = ink.clone().multiplyScalar(v); return '#' + c.getHexString(); };
      swell.addColorStop(0, at(0.12 * tone)); swell.addColorStop(0.45, at(tone > 1 ? 1 : tone)); swell.addColorStop(1, at(0.2 * tone));
      pen.fillStyle = swell;
      pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x + step, 0); pen.lineTo(x + step * 2.1, h); pen.lineTo(x + step * 1.1, h); pen.fill();
    }
  };
  const material = std('#FFFFFF', { rough: 0.9, flat: false, ...how });
  const tiled = (map) => { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / long, 1); return map; };
  material.map = tiled(canvasTex(LOW ? 128 : 384, LOW ? 16 : 48, wound(false)));
  if (!LOW) { material.bumpMap = tiled(canvasTex(384, 48, wound(true))); material.bumpMap.colorSpace = THREE.NoColorSpace; material.bumpScale = 2; }
  return material;
}

// A length of carpet bent over a stair. `line` is what it lies on, [x, y] points from the foot up, climbing
// along x; it runs `wide` across, its middle at `z`, and stands `thick` off the wood. `size` is the metres
// one uv spans, as woolly has it. Gives the `pile`, the `edge` that binds both sides and the upper end (uv
// in metres along, for cordWool), and `runs`, how far along the carpet each point of the line comes.
export function bentPile(line, z, wide, thick, size) {
  const out = line.map((p, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], [dx, dy] = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(dx, dy) || 1; return [-dy / long, dx / long]; });
  const top = line.map((p, i) => [p[0] + out[i][0] * thick, p[1] + out[i][1] * thick]);
  const face = { position: [], normal: [], uv: [], index: [] }, side = { position: [], normal: [], uv: [], index: [] }, runs = [];
  let run = 0;
  top.forEach(([x, y], i) => {
    if (i) run += Math.hypot(x - top[i - 1][0], y - top[i - 1][1]);
    runs.push(run);
    for (const e of [-1, 1]) {
      face.position.push(x, y, z + (e * wide) / 2); face.normal.push(out[i][0], out[i][1], 0);
      face.uv.push(0.5 + (e * 0.5 * wide) / size[0], run / size[1]);
      for (const [q, [px, py]] of [[x, y], line[i]].entries()) { side.position.push(px, py, z + (e * (wide + 0.004)) / 2); side.normal.push(out[i][0] * 0.5, out[i][1] * 0.5, e * 0.8); side.uv.push(run, q); }
    }
    if (i) {
      const a = (i - 1) * 2, s = (i - 1) * 4;
      face.index.push(a, a + 1, a + 3, a, a + 3, a + 2);
      side.index.push(s, s + 5, s + 1, s, s + 4, s + 5, s + 2, s + 3, s + 7, s + 2, s + 7, s + 6);
    }
  });
  const s = (top.length - 1) * 4, m = side.position.length / 3;
  for (const q of [s, s + 1, s + 2, s + 3]) { side.position.push(...side.position.slice(q * 3, q * 3 + 3)); side.normal.push(0.9, 0.4, 0); side.uv.push(q > s + 1 ? wide : 0, q % 2); }
  side.index.push(m, m + 3, m + 1, m, m + 2, m + 3);
  return { pile: shapeOf(face.position, face.normal, face.uv, face.index), edge: shapeOf(side.position, side.normal, side.uv, side.index), runs };
}

// Three lays of fringe, one over another, each with its own drawing and tone, `finish` putting the
// room's light on what they are made of. Each is a band of warp left bare, then knotted tassels.
function drawFringe(seed, { band, warp, tip }) {
  return (pen, w, h) => {
    let n = seed * 97;
    const rand = () => hash((n += 1) * 1.37 + seed);
    const tint = (color, v) => '#' + new THREE.Color(color).multiplyScalar(v).getHexString();
    pen.clearRect(0, 0, w, h);
    pen.save();
    pen.scale(w / 1530, h / 72);                     // drawn at one size, whatever the canvas
    [w, h] = [1530, 72];
    pen.fillStyle = band;
    pen.fillRect(0, 0, w, h * 0.13);
    for (let x = 0; x < w; x += 5) { pen.fillStyle = tint(band, rand() < 0.5 ? 0.6 : 1.3); pen.fillRect(x, 0, 2.5, h * 0.13); }
    const step = 17;
    let lean = 0;
    for (let x = step / 2; x < w; x += step) {
      if (rand() < 0.035) continue;                  // a tassel lost
      lean = lean * 0.8 + (rand() - 0.5) * 9;
      const long = h * (0.7 + rand() * 0.27);
      for (let k = 0; k < 12; k += 1) {
        const spread = (k / 11 - 0.5) * 13;
        const strand = pen.createLinearGradient(0, h * 0.3, 0, h);
        const v = 0.5 + rand() * 0.75;
        strand.addColorStop(0, tint(warp, v)); strand.addColorStop(1, tint(tip, v));
        pen.strokeStyle = strand;
        pen.lineWidth = 1 + rand() * 1.1;
        pen.beginPath(); pen.moveTo(x + spread * 0.36, h * 0.06); pen.lineTo(x + spread * 0.2, h * 0.3);
        pen.quadraticCurveTo(x + spread * 0.7 + lean * 0.4, h * 0.6, x + spread + lean + (rand() - 0.5) * 3, long);
        pen.stroke();
      }
      pen.fillStyle = tint(warp, 1.25); pen.beginPath(); pen.ellipse(x, h * 0.3, 4.4, h * 0.05, 0, 0, TAU); pen.fill();
      pen.fillStyle = 'rgba(30,18,8,0.7)'; pen.fillRect(x - 4, h * 0.34, 8, 2);
    }
    pen.restore();
  };
}
function lays(seed, finish, { band = '#A8926A', warp = '#C8AE80', tip = '#B09468' } = {}) {
  return [0, 1, 2].map((layer) => {
    const strands = canvasTex(LOW ? 765 : 1530, LOW ? 36 : 72, drawFringe(seed + layer, { band, warp, tip }));
    strands.wrapS = THREE.RepeatWrapping;
    const material = std(['#7A6A50', '#A08E6E', '#D0C09C'][layer], { rough: 0.95, flat: false });
    material.map = strands;
    material.alphaTest = 0.4;
    return finish(material);
  });
}
// How a lay falls from the carpet's edge to the floor: [how far out of its length, how high].
const FALL = [[0, 0.76], [0.27, 0.26], [1, 0]];
const PER = 2.04;                                    // metres of fringe to one drawing of it

// A fringe all round a carpet `r` in radius, `long` out from its edge.
export function roundFringe(parent, r, tall, { long = 0.09, seed = 5, finish = (m) => m, tones, sides = 96 } = {}) {
  const pieces = lays(seed, finish, tones).slice(LOW ? 1 : 0).map((material, k) => {
    const layer = LOW ? k + 1 : k, reach = long * (1 - layer * 0.07), turns = Math.round((TAU * r) / PER);
    const position = [], normal = [], uv = [], index = [];
    for (let i = 0; i <= sides; i += 1) for (const [j, [s, y]] of FALL.entries()) {
      const a = (i / sides) * TAU + layer * 0.21, d = r - 0.008 + reach * s;
      position.push(Math.sin(a) * d, y * tall + 0.0012 + layer * 0.0021, Math.cos(a) * d);
      normal.push(Math.sin(a) * 0.3, 0.95, Math.cos(a) * 0.3);
      uv.push((i / sides) * turns, 1 - s);
      if (i && j) { const n = FALL.length, c = i * n + j; index.push(c - n - 1, c - n, c, c - n - 1, c, c - 1); }
    }
    const mesh = new THREE.Mesh(shapeOf(position, normal, uv, index), material);
    mesh.name = 'carpet-fringe';
    parent.add(mesh);
    return mesh;
  });
  return pieces;
}
// The same off the two ends of a straight one, `rx` and `rz` half its size, its ends at x = -rx and rx.
export function endFringe(parent, rx, rz, tall, { long = 0.09, seed = 5, finish = (m) => m, tones, ends = [-1, 1] } = {}) {
  return lays(seed, finish, tones).slice(LOW ? 1 : 0).flatMap((material, k) => ends.map((end) => {
    const layer = LOW ? k + 1 : k, reach = long * (1 - layer * 0.07), position = [], normal = [], uv = [], index = [];
    for (const [i, side] of [-1, 1].entries()) for (const [j, [s, y]] of FALL.entries()) {
      position.push(end * (rx - 0.008 + reach * s), y * tall + 0.0012 + layer * 0.0021, side * end * (rz - 0.004));
      normal.push(end * 0.3, 0.95, 0);
      uv.push((i * rz * 2) / PER + layer * 0.31 + (end > 0 ? 0.5 : 0), 1 - s);
      if (i && j) { const n = FALL.length, c = i * n + j; index.push(c - n - 1, c - n, c, c - n - 1, c, c - 1); }
    }
    const mesh = new THREE.Mesh(shapeOf(position, normal, uv, index.reverse()), material);
    mesh.name = 'carpet-fringe';
    parent.add(mesh);
    return mesh;
  }));
}

// The soft dark a carpet's edge and its fringe lay on the boards about it, out to `reach` past them.
export function roundShade(parent, r, reach = 0.16, strength = 0.7) {
  const material = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  material.map = canvasTex(4, 64, (pen, w, h) => { const g = pen.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(5,3,2,' + strength + ')'); g.addColorStop(0.35, 'rgba(5,3,2,' + strength * 0.62 + ')'); g.addColorStop(1, 'rgba(5,3,2,0)'); pen.clearRect(0, 0, w, h); pen.fillStyle = g; pen.fillRect(0, 0, w, h); });
  material.polygonOffset = true;
  material.polygonOffsetFactor = material.polygonOffsetUnits = -1;
  const shape = new THREE.RingGeometry(r - 0.02, r + reach, 72, 1), { position, uv } = shape.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5, Math.hypot(position.getX(i), position.getY(i)) > r ? 0 : 1);
  const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), material);
  mesh.name = 'carpet-shade';
  parent.add(mesh);
  return mesh;
}

// A whole round carpet as a group: its pile in `wool` (already woolly, lit or not), its cord in `colors`,
// its fringe and the shade under them. `finish` puts the room's light on the cord and the fringe.
export function roundCarpet(wool, r, tall, { hole = 0, colors = ['#4A1610'], long = 0.09, seed = 5, finish = (m) => m, tones, shade = true, sides = 96 } = {}) {
  const group = new THREE.Group();
  group.name = 'round-carpet';
  if (shade && !LOW) roundShade(group, r, long + 0.07);
  if (long) roundFringe(group, r, tall, { long, seed, finish, tones, sides });
  const pile = new THREE.Mesh(roundPile(r, tall, { hole, sides }), wool);
  pile.name = 'carpet-pile';
  const bound = new THREE.Mesh(cord(ringPath(r, sides), tall), finish(cordWool(colors)));
  bound.name = 'carpet-cord';
  group.add(pile, bound);
  return group;
}
