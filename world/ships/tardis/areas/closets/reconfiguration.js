// The architectural reconfiguration room, behind its sonic door (kit.js has the room's coordinates):
// the machine that makes any other machine. A tree of coral and brass fills it, light running up its
// limbs from the floor, and from its twigs hang glass pods in which things are being grown. To the
// left the ship's own plan rearranges itself on a table; to the right is the bench where they are finished.
import { THREE, std, basic, canvasTex, lighting, shell, moulding, shadows, tiling, heap, scatter, FRONT, FLOOR_UP } from './kit.js';
import { metal, bone } from '../../worn.js';
import { coral, gallifreyan, roundel, disc, ring, TAU } from '../../kit.js';

const TREE = [0, -3.15];                              // where the trunk stands
const TABLE = [-1.45, -1.55];                         // the model's table
const BENCH = { x: 1.93, z: -1.95, long: 2.0, deep: 0.52, top: 0.9 };
const now = { value: 0 };

const V = (p) => new THREE.Vector3(...p);
const curved = (points) => new THREE.CatmullRomCurve3(points.map(V));
const lathe = (points, round = 10) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round);
const bent = (points, r, segs, sides = 4) => new THREE.TubeGeometry(curved(points), segs, r, sides, false);
const hoop = (r, thick, sides, round) => new THREE.TorusGeometry(r, thick, sides, round);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (r, h, sides = 6, open = false) => new THREE.CylinderGeometry(r, r, h, sides, 1, open);

// Where the roundels stand on a wall, as [across it from 0 to 1, height, whether lit].
const ROWS = [[0.98, 6], [1.54, 5], [2.1, 6]];
const STUDS = ROWS.flatMap(([y, n], row) => Array.from({ length: n }, (_, k) => [(k + (n === 6 ? 0.5 : 1)) / 6, y, scatter(row * 13 + k * 3 + 2) > 0.16]));

// The walls' dark bronze: plates, bolts and conduits, and the glow the lit roundels throw on them.
function plating(tall) {
  const draw = (paint) => canvasTex(1024, 744, (pen, w, h) => paint(pen, w, h, (u, y) => [u * w, h - (y / tall) * h], h / tall));
  const map = draw((pen, w, h, at, m) => {
    pen.fillStyle = '#86623E';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 420; k += 1) {
      const r = 10 + 60 * scatter(k * 1.9);
      const [x, y] = [scatter(k) * w, scatter(k + 0.37) * h];
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, k % 3 ? 'rgba(28,18,10,0.22)' : 'rgba(150,104,58,0.16)');
      g.addColorStop(1, 'rgba(60,40,20,0)');
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    seams(pen, w, at, m, '#1A100A', '#B08850');
  });
  const bump = draw((pen, w, h, at, m) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    seams(pen, w, at, m, '#000000', '#FFFFFF');
  });
  const glow = draw((pen, w, h, at, m) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'lighter';
    for (const [u, y, on] of STUDS) {
      if (!on) continue;
      const [px, py] = at(u, y);
      const g = pen.createRadialGradient(px, py, 0.1 * m, px, py, 0.52 * m);
      g.addColorStop(0, 'rgba(255,164,72,0.95)');
      g.addColorStop(0.45, 'rgba(190,96,30,0.46)');
      g.addColorStop(1, 'rgba(90,40,10,0)');
      pen.fillStyle = g;
      pen.fillRect(px - m, py - m, m * 2, m * 2);
    }
    pen.globalCompositeOperation = 'source-over';
  });
  return { map: tiling(map, 1), bump: tiling(bump, 1), glow: tiling(glow, 1) };
}
function seams(pen, w, at, m, dark, light) {
  const line = (a, b, ink, width) => {
    pen.strokeStyle = ink;
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(...a);
    pen.lineTo(...b);
    pen.stroke();
  };
  for (const y of [0.62, 2.48]) {
    line(at(0, y), at(1, y), dark, 6);
    for (let k = 0; k < 44; k += 1) {
      const [x, py] = at((k + 0.5) / 44, y + 0.06);
      pen.fillStyle = dark;
      disc(pen, x + 1, py + 1.5, 5);
      pen.fillStyle = light;
      disc(pen, x, py, 3.6);
    }
  }
  for (let k = 0; k <= 6; k += 1) line(at(k / 6, 0), at(k / 6, 0.62), dark, 4);
  for (let k = 0; k <= 3; k += 1) line(at(k / 3, 2.48), at(k / 3, 3.2), dark, 4);
  for (let k = 0; k < 6; k += 1) gallifreyan(pen, ...at((k + 0.5) / 6, 0.32), 0.2 * m, light, k + 2);
  for (let k = 0; k < 12; k += 1) {
    const [x, y] = at((k + 0.5) / 12, 2.8);
    if (k % 3 === 1) gallifreyan(pen, x, y, 0.17 * m, light, k + 5);
    else {
      pen.strokeStyle = light;
      pen.lineWidth = 3;
      ring(pen, x, y, (0.07 + 0.05 * scatter(k)) * m);
      ring(pen, x, y, 0.03 * m);
    }
  }
}

// The floor: dark polished stone, brass rings of writing let into it round the tree, and channels
// that run out from the roots to the walls.
function ground(half, deep) {
  const long = deep - FRONT;
  const sketch = (back, line, fine, extra) => canvasTex(1024, 1000, (pen, w, h) => {
    const m = w / (half * 2);
    const at = (x, z) => [(x + half) * m, ((z + deep) / long) * h];
    pen.fillStyle = back;
    pen.fillRect(0, 0, w, h);
    extra?.(pen, w, h, m, at);
    const [cx, cy] = at(...TREE);
    pen.lineCap = 'round';
    for (const [r, width] of [[0.92, 0.03], [1.0, 0.012], [1.62, 0.02], [1.7, 0.01], [2.5, 0.03]]) {
      pen.strokeStyle = line;
      pen.lineWidth = width * m;
      ring(pen, cx, cy, r * m);
    }
    for (let k = 0; k < 22; k += 1) {
      const a = (k / 22) * TAU + 0.07;
      const [x, y] = [cx + Math.cos(a) * 1.31 * m, cy + Math.sin(a) * 1.31 * m];
      const r = (0.1 + 0.1 * scatter(k * 2.7)) * m;
      if (k % 3 === 0) gallifreyan(pen, x, y, r, fine, k + 1);
      else {
        pen.strokeStyle = fine;
        pen.lineWidth = 0.012 * m;
        ring(pen, x, y, r * 0.8);
        pen.fillStyle = fine;
        disc(pen, x + r * 0.3, y, r * 0.2);
      }
    }
  });
  const channels = (pen, m, cx, cy, ink, width) => {
    pen.strokeStyle = ink;
    pen.lineWidth = width * m;
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * TAU + 0.25;
      pen.beginPath();
      for (let i = 0; i <= 20; i += 1) {
        const r = 0.3 + i * 0.17;
        const b = a + 0.16 * Math.sin(r * 2.6 + k * 1.7);
        pen.lineTo(cx + Math.cos(b) * r * m, cy + Math.sin(b) * r * m);
      }
      pen.stroke();
    }
  };
  const map = sketch('#17120F', '#A07C44', '#8A6838', (pen, w, h, m, at) => {
    for (let k = 0; k < 500; k += 1) {
      const r = 6 + 50 * scatter(k * 2.3);
      const [x, y] = [scatter(k * 1.1) * w, scatter(k + 0.61) * h];
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, k % 2 ? 'rgba(70,48,32,0.18)' : 'rgba(4,6,8,0.25)');
      g.addColorStop(1, 'rgba(20,14,10,0)');
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    channels(pen, m, ...at(...TREE), '#6A5030', 0.035);
    channels(pen, m, ...at(...TREE), '#0A1A18', 0.018);
  });
  const glow = canvasTex(512, 500, (pen, w, h) => {
    const m = w / (half * 2);
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    const [cx, cy] = [half * m, ((TREE[1] + deep) / long) * h];
    channels(pen, m, cx, cy, 'rgba(40,120,96,0.35)', 0.07);
    channels(pen, m, cx, cy, '#8CFFDC', 0.016);
  });
  return { map: tiling(map, half * 2, long), glow: tiling(glow, half * 2, long) };
}

// Light that runs: a bright run every couple of metres going out from the roots. "run" is how far
// from them, in metres.
const PULSE = 'float pulse(float run, float t) { float a = fract(run * 0.42 - t * 0.22); float b = fract(run * 0.27 - t * 0.31 + 0.4); return pow(a, 9.0) * 1.0 + pow(b, 16.0) * 0.8; }';

// The veins on the limbs, their uv the metres run and a number of their own.
function veins() {
  return new THREE.ShaderMaterial({
    uniforms: { time: now },
    vertexShader: 'varying vec2 vRun; varying float vFace; void main() { vRun = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vFace = abs(dot(normalize(normalMatrix * normal), normalize(at.xyz))); gl_Position = projectionMatrix * at; }',
    fragmentShader: `uniform float time; varying vec2 vRun; varying float vFace;
      ${PULSE}
      void main() {
        float lit = pulse(vRun.x + vRun.y * 0.37, time);
        vec3 color = mix(vec3(0.02, 0.16, 0.12), vec3(0.10, 0.62, 0.46), 0.35 + 0.65 * vFace) * 0.34;
        color += mix(vec3(0.10, 1.0, 0.62), vec3(0.80, 1.0, 0.74), lit) * lit * 1.7 * (0.3 + 0.7 * vFace);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// The pods' glass: clear in the middle and gold at the rim, with the light inside it pooled low, a
// window's glint on its shoulder, and each breathing in its own time (its uv's whole part).
function podGlass() {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: now },
    transparent: true,
    premultipliedAlpha: true,                         // it gives light as well as holding some back
    depthWrite: false,
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec2 vUvs; void main() { vUvs = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vP = at.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * at; }',
    fragmentShader: `uniform float time; varying vec3 vN; varying vec3 vP; varying vec2 vUvs;
      void main() {
        vec3 n = normalize(vN);
        vec3 e = normalize(-vP);
        float face = abs(dot(n, e));
        float rim = pow(1.0 - face, 2.2);
        float own = floor(vUvs.x);
        float breath = 0.78 + 0.22 * sin(time * (0.7 + 0.13 * mod(own, 5.0)) + own * 2.1);
        float low = smoothstep(0.85, 0.05, vUvs.y);
        vec3 gold = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.52, 0.16), rim);
        if (mod(own, 4.0) > 2.5) gold = mix(vec3(0.05, 0.55, 0.36), vec3(0.24, 0.95, 0.66), rim);
        float drop = length(vec2((vUvs.y - 0.72) * 2.2, 1.0 - face));
        vec3 color = gold * (0.035 + 0.13 * low + 0.95 * rim + 0.34 * exp(-drop * drop * 5.0)) * breath;
        vec3 mid = normalize(normalize(vec3(-0.5, 0.75, 0.55)) + e);
        float glint = smoothstep(0.991, 0.997, dot(n, mid)) + 0.16 * smoothstep(0.93, 0.99, dot(n, normalize(normalize(vec3(0.7, -0.2, 0.5)) + e)));
        color += vec3(1.0, 0.90, 0.72) * glint * 0.9;
        gl_FragColor = vec4(color, clamp(0.08 + 0.10 * low + 0.45 * rim + glint * 0.6, 0.0, 0.95));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return material;
}

// A thing in a pod, half made: solid up to where it has grown, its edge there bright and ragged. It
// grows and thins again as the machine thinks better of it.
function growing(material) {
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader, renderer) => {
    was.call(material, shader, renderer);
    shader.uniforms.time = now;
    shader.vertexShader = 'varying vec4 vGrown;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGrown = vec4(position, dot(modelMatrix[3].xyz, vec3(3.1, 5.7, 4.3)));');
    shader.fragmentShader = 'uniform float time;\nvarying vec4 vGrown;\n' + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float ragged = 0.012 * sin(vGrown.x * 190.0 + vGrown.w) * sin(vGrown.z * 170.0) + 0.006 * sin(vGrown.x * 420.0 + vGrown.z * 380.0);
        float made = 0.066 + 0.056 * sin(time * 0.23 + vGrown.w) + ragged - vGrown.y;
        if (made < 0.0) discard;`)
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(0.35, 1.0, 0.75) * 1.6 * smoothstep(0.012, 0.0, made);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => key + ' growing';
  return material;
}

export function build(ctx) {
  const { room, mats, plain } = ctx;
  const light = lighting(ctx, {
    lamps: [
      { at: [0, 1.75, -2.2], color: '#FFD9A8', power: 1.0, reach: 1.9 },
      { at: [0, 0.55, -2.75], color: '#58E8B8', power: 0.75, reach: 1.3 },
      { at: [1.78, 1.36, -1.53], color: '#FFD8A8', power: 2.6, reach: 0.62 },
      { at: [-1.45, 1.25, -1.55], color: '#8CE8D0', power: 0.7, reach: 0.9 },
    ],
    sky: '#6A5642',
    bounce: '#4A4232',
  });
  const pods = podLit(light, plain);
  const brass = pods(metal(std('#C8A062', { rough: 0.24, metal: 0.85, flat: false }), { bare: '#FFE4B0', grime: 0.5 }));
  const bronze = pods(metal(std('#6A5036', { rough: 0.42, metal: 0.6, flat: false }), { bare: '#B08850', grime: 0.7 }));
  const oak = light(metal(std('#86623E', { rough: 0.36, flat: false, emissive: '#140D07', ei: 1 }), { bare: '#8A6038', grime: 0.6, bareMetal: 0 }));
  const steel = light(metal(std('#A8B0B0', { rough: 0.25, metal: 0.8, flat: false }), { bare: '#E0E4E0' }));
  const skin = std('#D8C8B0', { rough: 0.8, flat: false, emissive: '#1A130C', ei: 1 });
  skin.map = mats.coral.map;
  skin.bumpMap = mats.coral.bumpMap;
  skin.bumpScale = 0.8;
  const bark = pods(bone(skin));
  const pile = heap(room);
  const dark = shadows(room);

  walls(ctx, { light, pods, pile, brass, bronze });
  const moving = [];
  tree(ctx, { light, pile, dark, bark, brass, moving });
  model(ctx, { light, pile, dark, brass, bronze, oak, moving });
  bench(ctx, { light, pile, dark, brass, bronze, oak, steel, moving });
  pile.done();
  dark.done();

  const own = light.lamps.map((c) => c.clone());
  return {
    idle(t) {
      now.value = t;
      light.lamps[0].copy(own[0]).multiplyScalar(0.94 + 0.06 * Math.sin(t * 0.8));
      light.lamps[1].copy(own[1]).multiplyScalar(0.8 + 0.3 * Math.max(0, Math.sin(t * 1.38)));
      for (const move of moving) move(t);
    },
  };
}

// The shell, its roundels, the ribs overhead and what hangs on the wall the door is in.
function walls(ctx, { light, pods, pile, brass, bronze }) {
  const { half, deep, tall, c, mats } = ctx;
  const long = deep - FRONT;
  const skins = plating(tall);
  const plate = pods(std('#FFFFFF', { rough: 0.42, metal: 0.45, flat: false, emissive: '#FFFFFF', ei: 0.85 }));
  plate.map = skins.map;
  plate.bumpMap = skins.bump;
  plate.bumpScale = 2;
  plate.emissiveMap = skins.glow;
  // One picture to each wall, laid from end to end.
  const face = (w) => new THREE.PlaneGeometry(w, tall);
  for (const s of [-1, 1]) pile.put(plate, face(long).rotateY((-s * Math.PI) / 2), [s * half, tall / 2, -(FRONT + deep) / 2]);
  pile.put(plate, face(half * 2), [0, tall / 2, -deep]);
  const under = ground(half, deep);
  const floor = pods(std('#FFFFFF', { rough: 0.33, metal: 0.25, flat: false, emissive: '#FFFFFF', ei: 1.3 }));
  floor.map = under.map;
  floor.emissiveMap = under.glow;
  const was = floor.onBeforeCompile;
  const key = floor.customProgramCacheKey();
  floor.onBeforeCompile = (shader, renderer) => {
    was.call(floor, shader, renderer);
    shader.uniforms.time = now;
    shader.fragmentShader = (ctx.plain ? 'uniform float time;\n' : '') + shader.fragmentShader.replace('void main() {', PULSE + '\nvoid main() {').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float out_ = length(vInRoom.xz - vec2(${TREE[0].toFixed(2)}, ${TREE[1].toFixed(2)}));
      totalEmissiveRadiance *= 0.16 + 1.5 * pulse(out_, time);`);
  };
  floor.customProgramCacheKey = () => key + ' channels';
  const lid = pods(std('#5A4430', { rough: 0.6, metal: 0.4, flat: false }));
  const front = pods(std('#FFFFFF', { rough: 0.42, metal: 0.45, flat: false }));
  front.map = tiling(skins.map.clone(), half * 2, tall);
  front.bumpMap = tiling(skins.bump.clone(), half * 2, tall);
  front.bumpScale = 2;
  shell(ctx, { floor: null, ceiling: lid, sides: null, back: null, front, throat: bronze });
  const slab = new THREE.PlaneGeometry(half * 2, long).rotateX(-Math.PI / 2);
  const uv = slab.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * half * 2, uv.getY(i) * long);
  pile.put(floor, slab, [0, FLOOR_UP, -(FRONT + deep) / 2]);
  pile.put(bronze, new THREE.PlaneGeometry(c.w, FRONT).rotateX(-Math.PI / 2), [0, FLOOR_UP, -FRONT / 2]);
  moulding(ctx, pile, bronze, 0.07, 0.14, 0.04);
  moulding(ctx, pile, brass, 0.62, 0.025, 0.012);
  moulding(ctx, pile, brass, 2.48, 0.03, 0.026);
  moulding(ctx, pile, bronze, tall - 0.06, 0.12, 0.09);
  // The roundels.
  const round = roundel(0.29, 0.035);
  const fins = pods(mats.fins.clone());
  const lens = mats.lens.clone();
  lens.color.set('#FFE2BC');
  const shut = pods(std('#8A6A46', { rough: 0.32, metal: 0.55, flat: false, emissive: '#1E130A', ei: 1 }));   // where a roundel has been let go dark
  const stud = (put, u, y, on) => {
    put(fins, round.frame, y, u);
    put(on ? lens : shut, round.lens, y, u);
  };
  for (const [u, y, on] of STUDS) {
    for (const s of [-1, 1]) stud((m, g) => pile.put(m, g, [s * (half - 0.002), y, -deep + (s > 0 ? 1 - u : u) * long], [0, (-s * Math.PI) / 2, 0]), u, y, on);
    stud((m, g) => pile.put(m, g, [-half + u * half * 2, y, -deep + 0.002]), u, y, on);
  }
  // Bronze ribs from the corners to a ring over the tree.
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * TAU + 0.31;
    const reach = Math.min(half / Math.abs(Math.sin(a)), (Math.cos(a) > 0 ? TREE[1] + deep - 0 + 1.0 : 1.65) / Math.abs(Math.cos(a)), 2.75) - 0.02;
    pile.put(bronze, box(0.07, 0.09, reach - 0.45), [Math.sin(a) * (0.45 + reach) / 2, tall - 0.045, TREE[1] + (Math.cos(a) * (0.45 + reach)) / 2], [0, a, 0]);
  }
  pile.put(brass, hoop(0.47, 0.045, 4, 22).rotateX(Math.PI / 2), [TREE[0], tall - 0.03, TREE[1]]);
  // By the door: pipes and dials to the left of it as one looks back, a drawing of the ship to the right.
  const z = -FRONT;
  for (const [x, r, m] of [[-0.86, 0.03, brass], [-1.08, 0.03, brass], [-1.82, 0.04, bronze]]) {
    pile.put(m, rod(r, tall, 7, true), [x, tall / 2, z - r - 0.01]);
    for (const y of [0.5, 2.3]) pile.put(brass, rod(r + 0.012, 0.035, 7), [x, y, z - r - 0.01]);
  }
  const dial = light(std('#FFFFFF', { rough: 0.3, flat: false, emissive: '#FFFFFF', ei: 0.5 }));
  dial.map = dial.emissiveMap = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#F0E2BE';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#3A2414';
    for (let k = 0; k <= 30; k += 1) {
      const a = Math.PI * (0.8 + (1.4 * k) / 30);
      pen.lineWidth = k % 5 ? 2 : 5;
      pen.beginPath();
      pen.moveTo(w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * w * 0.44);
      pen.lineTo(w / 2 + Math.cos(a) * w * (k % 5 ? 0.39 : 0.35), h / 2 + Math.sin(a) * w * (k % 5 ? 0.39 : 0.35));
      pen.stroke();
    }
    gallifreyan(pen, w / 2, h * 0.64, w * 0.13, '#7A3A1C', 4);
  });
  for (const [x, y, r, turn] of [[-1.44, 1.78, 0.17, -0.6], [-1.3, 1.38, 0.1, 0.5], [-1.58, 1.36, 0.12, 1.2], [-1.44, 1.05, 0.13, -1.1]]) {
    pile.put(brass, lathe([[r + 0.02, 0], [r + 0.022, 0.03], [r + 0.006, 0.05]], 14).rotateX(-Math.PI / 2), [x, y, z]);
    pile.put(dial, new THREE.CircleGeometry(r, 16).rotateY(Math.PI), [x, y, z - 0.03]);
    pile.put(bronze, box(0.008, r * 0.8, 0.004), [x + Math.sin(turn) * r * 0.32, y + Math.cos(turn) * r * 0.32, z - 0.036], [0, 0, -turn]);
  }
  pile.put(bronze, bent([[-1.44, 0.92, z - 0.03], [-1.44, 0.7, z - 0.05], [-1.2, 0.6, z - 0.05], [-1.08, 0.55, z - 0.04]], 0.016, 10), [0, 0, 0]);
  const sheet = light(std('#FFFFFF', { rough: 0.8, flat: false, emissive: '#FFFFFF', ei: 0.35 }));
  sheet.map = sheet.emissiveMap = blueprint();
  pile.put(sheet, new THREE.PlaneGeometry(0.92, 1.22, 6, 1).rotateY(Math.PI), [1.32, 1.52, z - 0.02]);
  for (const e of [-1, 1]) pile.put(brass, rod(0.016, 0.98, 7).rotateZ(Math.PI / 2), [1.32, 1.52 + e * 0.62, z - 0.03]);
}

// A drawing of a tall blue box, on blue: the ship as it looks from outside, with notes nobody else can read.
function blueprint() {
  return canvasTex(384, 512, (pen, w, h) => {
    const wash = pen.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, '#1C4A7C');
    wash.addColorStop(1, '#123056');
    pen.fillStyle = wash;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(170,210,240,0.14)';
    pen.lineWidth = 1;
    for (let k = 0; k < 24; k += 1) {
      pen.strokeRect(0, k * 24, w, 24);
      pen.strokeRect(k * 24, 0, 24, h);
    }
    pen.strokeStyle = '#CFE8F8';
    pen.lineWidth = 2.4;
    const [x, y, bw, bh] = [w * 0.3, h * 0.24, w * 0.4, h * 0.6];
    pen.strokeRect(x, y, bw, bh);
    pen.strokeRect(x - 8, y + bh, bw + 16, 12);
    pen.strokeRect(x - 4, y - 14, bw + 8, 14);
    pen.strokeRect(x + 12, y - 26, bw - 24, 12);
    pen.strokeRect(w / 2 - 6, y - 46, 12, 20);
    for (const s of [0, 1]) {
      const dx = x + 8 + s * (bw / 2 - 2);
      for (let r = 0; r < 4; r += 1) pen.strokeRect(dx, y + 12 + r * (bh / 4 - 1), bw / 2 - 14, bh / 4 - 12);
      pen.strokeRect(dx + 5, y + 18, bw / 2 - 24, bh / 4 - 24);
    }
    pen.lineWidth = 1.2;
    for (const e of [0.06, 0.94]) {
      pen.beginPath();
      pen.moveTo(w * e, y);
      pen.lineTo(w * e, y + bh);
      pen.stroke();
    }
    gallifreyan(pen, w * 0.16, h * 0.14, 34, '#CFE8F8', 5);
    gallifreyan(pen, w * 0.83, h * 0.42, 26, '#CFE8F8', 9);
    gallifreyan(pen, w * 0.16, h * 0.7, 28, '#CFE8F8', 3);
    gallifreyan(pen, w * 0.84, h * 0.8, 20, '#F0B878', 6);
  });
}

// The tree: coral limbs plaited into a trunk and spread under the ceiling, brass bands about them,
// veins of light, roots, and the pods.
function tree(ctx, { light, pile, dark, bark, brass, moving }) {
  const { room, plain } = ctx;
  const [tx, tz] = TREE;
  const spare = new THREE.Group();
  const limb = (points, r0, r1, segs, sides, seed) => pile.put(bark, coral(spare, points, r0, r1, bark, segs, sides, seed).geometry, [0, 0, 0]);
  const glowing = veins();
  // A vein laid along a limb, winding a little about it, from "from" metres on.
  const vein = (curve, r0, r1, turn, segs, from, own, thick = 0.007, start = 0) => {
    const frames = curve.computeFrenetFrames(segs, false);
    const points = [];
    for (let i = 0; i <= segs; i += 1) {
      const u = start + (i / segs) * (1 - start);
      const a = turn + u * 4.2;
      const r = (r0 + (r1 - r0) * u) * (1 + 0.9 * (1 - u) ** 8) * 1.13;
      const k = Math.min(segs, Math.round(u * segs));
      points.push(curve.getPointAt(u).addScaledVector(frames.normals[k], Math.cos(a) * r).addScaledVector(frames.binormals[k], Math.sin(a) * r));
    }
    const line = new THREE.CatmullRomCurve3(points);
    const long = line.getLength();
    const tube = new THREE.TubeGeometry(line, segs, thick, 3, false);
    const uv = tube.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, from + uv.getX(i) * long, own);
    pile.put(glowing, tube, [0, 0, 0]);
    return long;
  };

  // Seven limbs, each from its own root round the foot, twisting up the trunk and out.
  const LIMBS = [[0.35, 1.5, 2.72], [1.25, 1.85, 2.62], [2.15, 1.6, 2.86], [3.1, 1.15, 2.8], [4.05, 1.55, 2.84], [4.95, 1.9, 2.66], [5.85, 1.62, 2.74]];
  const ends = [];
  LIMBS.forEach(([a, reach, high], k) => {
    const on = (turn, r, y) => [tx + Math.sin(a + turn) * r, y, tz + Math.cos(a + turn) * r];
    const points = [on(-1.5, 0.3, -0.02), on(-1.15, 0.17, 0.42), on(-0.75, 0.14, 0.95), on(-0.35, 0.16, 1.45), on(-0.08, 0.36, 1.95), on(0.04, reach * 0.52, 2.38), on(-0.03, reach * 0.8, high), on(0.06, reach, high + 0.12)];
    const r0 = 0.074 + 0.03 * scatter(k * 3.1);
    limb(points, r0, 0.02, plain ? 12 : 14, 7, k * 2.3);
    const curve = curved(points);
    vein(curve, r0, 0.02, k * 1.3, plain ? 14 : 20, 0, k, 0.006);
    if (k % 2 === 0) vein(curve, r0, 0.02, k * 1.3 + 2.6, plain ? 12 : 18, 0.7, k + 9, 0.0045);
    ends.push(curve);
  });
  limb([[tx, 0, tz], [tx + 0.02, 0.8, tz], [tx - 0.02, 1.6, tz], [tx, 2.2, tz], [tx + 0.03, 3.2, tz]], 0.1, 0.05, 10, 6, 5.5);
  canopy(pile, ends, bark, glowing);
  // Brass bands where the limbs are plaited, bolted on when the tree was young and half grown over.
  for (const [y, r, tilt] of [[0.62, 0.235, 0.08], [1.18, 0.215, -0.1]]) {
    pile.put(brass, new THREE.CylinderGeometry(r, r, 0.055, 18, 1, true), [tx, y, tz], [tilt, 0, tilt * 0.6]);
    for (const e of [y > 1 ? 1 : -1]) pile.put(brass, hoop(r, 0.01, 3, 15).rotateX(Math.PI / 2), [tx, y + e * 0.028, tz], [tilt, 0, tilt * 0.6]);
  }
  // Roots over the floor.
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * TAU + 0.25;
    const long = 0.6 + 0.24 * scatter(k * 4.7);
    const on = (r, y, w) => [tx + Math.cos(a + w) * r, y, tz + Math.sin(a + w) * r];
    limb([on(0.16, 0.22, 0), on(0.34, 0.075, 0.12), on(0.55, 0.03, -0.1), on(long + 0.12, -0.02, 0.1)], 0.056, 0.014, 6, 5, k * 1.9);
  }
  dark.put(tx, tz, 2.1, 2.1);

  // The pods: [limb, how far along it, out or in from there, the pod's middle height, its size, what is in it].
  const PODS = [
    [5, 0.60, [-0.02, 0.10], 1.62, 1.05, 'cup'], [6, 0.68, [-0.18, 0.12], 1.20, 1.0, 'key'], [1, 0.60, [0.04, 0.10], 1.72, 0.9, 'cog'],
    [0, 0.70, [0.19, 0.04], 1.42, 1.15, 'box'], [0, 0.62, [-0.16, 0.16], 1.92, 0.75, 'bulb'], [6, 0.86, [0.02, 0.1], 2.36, 0.85, 'watch'],
    [0, 0.92, [0.05, 0.05], 2.38, 0.8, 'sonic'], [1, 0.86, [0.02, 0.05], 2.36, 0.95, 'roundel'], [5, 0.86, [0.0, 0.05], 2.35, 0.95, 'banana'],
    [4, 0.82, [0, 0], 2.4, 0.85, 'shoot'], [5, 0.72, [-0.05, 0.4], 2.4, 0.7, 'cog'],
  ];
  const glass = podGlass();
  const shells = heap(room);
  const outline = [[0.004, -0.2], [0.045, -0.192], [0.088, -0.163], [0.118, -0.112], [0.133, -0.04], [0.125, 0.04], [0.098, 0.112], [0.045, 0.175]];
  const spark = basic('#FFF0CC');
  PODS.forEach(([k, u, [dx, dz], y, size, what], i) => {
    const from = ends[k].getPointAt(u);
    const at = [from.x + dx, y, from.z + dz];
    const top = y + 0.19 * size;
    const hang = [[from.x, from.y - 0.01, from.z], [from.x + dx * 0.55, from.y - 0.02 - (from.y - top) * 0.18, from.z + dz * 0.55], [at[0] + 0.02, top + (from.y - top) * 0.4, at[2]], [at[0], top, at[2]]];
    limb(hang, 0.018, 0.01, 5, 4, i);
    vein(curved(hang), 0.018, 0.01, i, 5, 2.4 + i * 0.1, i, 0.004);
    const pod = lathe(outline, plain ? 10 : 15);
    const uv = pod.attributes.uv;
    for (let j = 0; j < uv.count; j += 1) uv.setX(j, i + 0.5 + uv.getX(j) * 0.4);
    shells.put(glass, pod, at, [0, i, 0], [size, size, size]);
    // A turned brass cap and four sepals clasping the glass.
    pile.put(brass, lathe([[0.012, 0.235], [0.02, 0.22], [0.022, 0.2], [0.056, 0.178], [0.05, 0.155]], 7), at, [0, 0, 0], [size, size, size]);
    for (let j = 0; j < 3; j += 1) {
      const long = [0.02, -0.03, 0.05, -0.08][(i + j) % 4];
      pile.put(brass, bent([[0.05, 0.165, 0], [0.09, 0.128, 0], [0.122, 0.07, 0], [long < 0 ? 0.137 : 0.134, long, 0]], 0.0055, 4, 3), at, [0, (j * TAU) / 3 + i, 0], [size, size, size]);
    }
    pile.put(spark, new THREE.OctahedronGeometry(0.012), [at[0], at[1] + 0.135 * size, at[2]], [0, i, 0], [1, 1.6, 1]);
    POD_AT[i].set(at[0], at[1], at[2]);
    const thing = made(what, light);
    thing.position.set(...at);
    thing.scale.setScalar(size * 1.05);
    room.add(thing);
    moving.push((t) => {
      thing.rotation.y = t * (0.16 + 0.05 * (i % 3)) * (i % 2 ? 1 : -1) + i;
    });
  });
  shells.done();
}

// Fine twigs off the ends of the limbs, close under the ceiling, a bud of light on each.
function canopy(pile, ends, bark, glowing) {
  ends.forEach((curve, k) => {
    for (let i = 0; i < 7; i += 1) {
      const n = k * 8 + i;
      const from = curve.getPointAt(0.66 + 0.34 * ((i + scatter(n)) / 8));
      const a = scatter(n * 1.7 + 3) * TAU;
      const long = 0.2 + 0.32 * scatter(n * 2.9 + 1);
      const rise = Math.min(3.13 - from.y, 0.05 + 0.3 * scatter(n * 4.1));
      const tip = [Math.max(-2.12, Math.min(2.12, from.x + Math.sin(a) * long)), from.y + rise, Math.max(-4.72, from.z + Math.cos(a) * long)];
      const mid = [(from.x + tip[0]) / 2 + 0.05 * Math.cos(a), from.y + rise * 0.3, (from.z + tip[2]) / 2 - 0.05 * Math.sin(a)];
      pile.put(bark, bent([from.toArray(), mid, tip], 0.0065, 3, 3), [0, 0, 0]);
      const bud = new THREE.OctahedronGeometry(0.011 + 0.012 * scatter(n * 5.3));
      const uv = bud.attributes.uv;
      for (let j = 0; j < uv.count; j += 1) uv.setXY(j, 3.2 + long, k + 0.01);
      pile.put(glowing, bud, tip, [0, a, 0], [1, 1.5, 1]);
    }
  });
}

// The pods' own light on what is near them, breathing as they do.
const POD_AT = Array.from({ length: 11 }, () => new THREE.Vector3(0, -99, 0));
const PODLIGHT = `{
  vec3 n = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 eye = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);
  float sharp = clamp(1.0 - roughnessFactor, 0.0, 1.0);
  vec3 body = diffuseColor.rgb * (1.0 - 0.6 * metalnessFactor);
  vec3 gloss = mix(vec3(0.05), diffuseColor.rgb, metalnessFactor);
  for (int i = 0; i < 11; i++) {
    vec3 way = podAt[i] - vInRoom;
    float d = max(length(way) - 0.1, 0.02);
    way = normalize(way);
    float own = float(i);
    vec3 tint = mod(own, 4.0) > 2.5 ? vec3(0.42, 1.0, 0.76) : vec3(1.0, 0.60, 0.26);
    float breath = 0.78 + 0.22 * sin(time * (0.7 + 0.13 * mod(own, 5.0)) + own * 2.1);
    float glint = pow(max(dot(n, normalize(way + eye)), 0.0), exp2(2.0 + 7.0 * sharp)) * (0.1 + 1.5 * sharp * sharp);
    outgoingLight += tint * breath * 0.62 / (1.0 + 14.0 * d * d) * (body * max((dot(n, way) + 0.25) / 1.25, 0.0) + gloss * glint * step(0.0, dot(n, way)));
  }
}
#include <opaque_fragment>`;
function podLit(light, plain) {
  return (material) => {
    light(material);
    if (plain) return material;
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      shader.uniforms.time = now;
      shader.uniforms.podAt = { value: POD_AT };
      shader.fragmentShader = 'uniform float time;\nuniform vec3 podAt[11];\n' + shader.fragmentShader.replace('#include <opaque_fragment>', PODLIGHT);
    };
    material.customProgramCacheKey = () => key + ' pods';
    return material;
  };
}

// The things in the pods, each about 20 cm tall round its own middle.
const inks = new WeakMap();
function made(what, light) {
  if (!inks.has(light)) inks.set(light, {});
  const own = inks.get(light);
  const ink = (color, o = {}) => (own[color] ??= growing(light(std(color, { rough: 0.35, metal: 0.3, flat: false, emissive: color, ei: 0.28, ...o }))));
  const group = new THREE.Group();
  const pile = heap(group);
  const gold = ink('#D8A850', { metal: 0.7 });
  const pale = ink('#E8E2D4');
  if (what === 'box') {
    const blue = ink('#0838B8', { ei: 0.5 });
    pile.put(blue, box(0.1, 0.18, 0.1), [0, -0.01, 0]);
    pile.put(blue, box(0.116, 0.012, 0.116), [0, -0.1, 0]);
    pile.put(blue, box(0.108, 0.016, 0.108), [0, 0.085, 0]);
    pile.put(blue, box(0.08, 0.014, 0.08), [0, 0.098, 0]);
    for (let k = 0; k < 4; k += 1) for (const s of [-1, 1]) for (let r = 0; r < 4; r += 1) {
      const a = (k * Math.PI) / 2;
      const out = 0.0508;
      pile.put(r === 3 ? pale : ink('#062A86'), new THREE.PlaneGeometry(0.036, 0.034), [Math.sin(a) * out + Math.cos(a) * s * 0.023, -0.074 + r * 0.042, Math.cos(a) * out - Math.sin(a) * s * 0.023], [0, a, 0]);
    }
  } else if (what === 'key') {
    pile.put(gold, hoop(0.036, 0.009, 4, 13), [0, 0.06, 0]);
    pile.put(gold, rod(0.009, 0.13, 7), [0, -0.035, 0]);
    pile.put(gold, box(0.036, 0.014, 0.008), [0.02, -0.088, 0]);
    pile.put(gold, box(0.026, 0.014, 0.008), [0.015, -0.062, 0]);
    pile.put(gold, rod(0.016, 0.012, 9), [0, 0.018, 0]);
  } else if (what === 'cog') {
    pile.put(gold, hoop(0.058, 0.014, 4, 15), [0, 0, 0]);
    for (let k = 0; k < 10; k += 1) pile.put(gold, box(0.02, 0.024, 0.02), [Math.sin((k / 10) * TAU) * 0.078, Math.cos((k / 10) * TAU) * 0.078, 0], [0, 0, (-k / 10) * TAU]);
    for (let k = 0; k < 3; k += 1) pile.put(gold, box(0.012, 0.11, 0.01), [0, 0, 0], [0, 0, (k * Math.PI) / 3]);
    pile.put(gold, rod(0.016, 0.03, 8).rotateX(Math.PI / 2), [0, 0, 0]);
  } else if (what === 'cup') {
    pile.put(pale, lathe([[0.02, -0.05], [0.026, -0.045], [0.05, -0.015], [0.06, 0.03], [0.063, 0.045]], 11), [0, 0, 0]);
    pile.put(pale, lathe([[0.0, -0.058], [0.05, -0.056], [0.085, -0.04]], 13), [0, 0, 0]);
    pile.put(gold, hoop(0.063, 0.003, 3, 16).rotateX(Math.PI / 2), [0, 0.045, 0]);
    pile.put(pale, new THREE.TorusGeometry(0.022, 0.005, 4, 10, Math.PI * 1.2).rotateZ(-Math.PI * 0.6), [0.06, 0.01, 0]);
  } else if (what === 'bulb') {
    pile.put(pale, lathe([[0, 0.085], [0.035, 0.075], [0.056, 0.035], [0.045, -0.005], [0.022, -0.035]], 12), [0, 0, 0]);
    pile.put(gold, lathe([[0.022, -0.035], [0.024, -0.05], [0.02, -0.056], [0.024, -0.064], [0.02, -0.07], [0.01, -0.085]], 9), [0, 0, 0]);
  } else if (what === 'watch') {
    pile.put(gold, lathe([[0, -0.014], [0.05, -0.012], [0.06, 0], [0.05, 0.012], [0, 0.014]], 13).rotateX(Math.PI / 2), [0, -0.012, 0]);
    pile.put(gold, hoop(0.04, 0.003, 3, 14), [0, -0.012, 0.015]);
    pile.put(gold, hoop(0.016, 0.004, 4, 10), [0, 0.074, 0]);
    for (let k = 0; k < 5; k += 1) pile.put(gold, hoop(0.009, 0.003, 3, 6), [Math.sin(k * 1.26) * 0.022, -0.012 + Math.cos(k * 1.26) * 0.022, 0.0155]);
  } else if (what === 'sonic') {
    pile.put(ink('#B8BCC0', { metal: 0.8 }), lathe([[0, -0.1], [0.012, -0.098], [0.013, -0.02], [0.016, -0.012], [0.016, 0.03], [0.011, 0.036], [0.011, 0.066], [0.015, 0.07], [0.015, 0.082]], 9), [0, 0, 0], [0, 0, 0.25]);
    pile.put(pale, rod(0.0135, 0.05, 9), [0.014, -0.055, 0], [0, 0, 0.25]);
    pile.put(ink('#4AA8FF', { ei: 1.5 }), new THREE.SphereGeometry(0.012, 8, 5), [-0.022, 0.088, 0]);
  } else if (what === 'roundel') {
    const { frame, lens } = roundel(0.13, 0.02);
    pile.put(ink('#7A5A34', { metal: 0.6 }), frame, [0, 0, -0.01]);
    pile.put(ink('#FFC060', { ei: 1.1 }), lens, [0, 0, -0.01]);
  } else if (what === 'banana') {
    const line = curved([[-0.05, 0.075, 0], [-0.012, 0.03, 0], [0.004, -0.02, 0], [-0.022, -0.085, 0]]);
    const skin = new THREE.TubeGeometry(line, 10, 0.022, 6, false);
    const p = skin.attributes.position;
    for (let i = 0; i <= 10; i += 1) {
      const mid = line.getPointAt(i / 10);
      const k = 0.25 + 0.8 * Math.sin(Math.PI * (0.08 + 0.84 * (i / 10))) ** 0.6;
      for (let j = 0; j <= 6; j += 1) {
        const n = i * 7 + j;
        p.setXYZ(n, mid.x + (p.getX(n) - mid.x) * k, mid.y + (p.getY(n) - mid.y) * k, p.getZ(n) * k);
      }
    }
    skin.computeVertexNormals();
    pile.put(ink('#F2C82C'), skin, [0.02, 0, 0]);
  } else {
    // A shoot of the ship's own coral, new grown.
    const spare = new THREE.Group();
    const stem = (points, r) => pile.put(ink('#E8C8A0', { rough: 0.8, metal: 0 }), coral(spare, points, r, r * 0.35, null, 6, 5, r * 90).geometry, [0, 0, 0]);
    stem([[0, -0.1, 0], [0.012, -0.03, 0.01], [-0.008, 0.03, 0], [0.01, 0.1, 0.01]], 0.017);
    stem([[0.006, -0.03, 0], [0.04, 0.0, 0.01], [0.055, 0.06, 0.02]], 0.011);
    stem([[0, 0.0, 0], [-0.035, 0.03, -0.01], [-0.045, 0.085, 0]], 0.01);
  }
  pile.done();
  return group;
}

// The ship's own plan on its table: fifteen small rooms in a tray for sixteen, for ever changing places.
function model(ctx, { light, pile, dark, brass, bronze, oak, moving }) {
  const { room } = ctx;
  const [x, z] = TABLE;
  const top = 0.86;
  pile.put(bronze, lathe([[0.3, 0], [0.3, 0.035], [0.2, 0.06], [0.1, 0.1], [0.07, 0.2], [0.095, 0.3], [0.06, 0.42], [0.055, 0.6], [0.1, 0.7], [0.3, 0.76], [0.42, 0.78]], 12), [x, 0, z]);
  pile.put(oak, lathe([[0.4, 0.77], [0.445, 0.78], [0.45, 0.81], [0.43, 0.83], [0, 0.83]], 20), [x, 0, z]);
  pile.put(brass, hoop(0.425, 0.014, 3, 22).rotateX(Math.PI / 2), [x, 0.838, z]);
  pile.put(brass, hoop(0.075, 0.018, 4, 11).rotateX(Math.PI / 2), [x, 0.42, z]);
  dark.put(x, z, 1.2, 1.2);
  const pitch = 0.128;
  const turn = 0.32;
  const tray = new THREE.Group();
  tray.position.set(x, top - 0.02, z);
  tray.rotation.y = turn;
  room.add(tray);
  const rims = heap(tray);
  for (let k = 0; k < 5; k += 1) {
    for (const along of [0, 1]) rims.put(brass, along ? box(pitch * 4 + 0.012, 0.012, 0.006) : box(0.006, 0.012, pitch * 4 + 0.012), along ? [0, 0, (k - 2) * pitch] : [(k - 2) * pitch, 0, 0]);
  }
  rims.done();
  // Each small room's sides, sixteen to the picture: what is lit behind its windows.
  const sides = canvasTex(512, 512, (pen, w) => {
    const s = w / 4;
    const lit = ['#FFC468', '#7CE8D0', '#FFB050', '#58E0A0', '#FF9A4A', '#FFE0A0', '#6AB8FF', '#FFC870', '#C890FF', '#FFB860', '#80F0C0', '#FF8A5A', '#FFD890', '#58D0E8', '#FFC060', '#FFE8C0'];
    for (let k = 0; k < 16; k += 1) {
      const [px, py] = [(k % 4) * s, Math.floor(k / 4) * s];
      pen.fillStyle = '#241810';
      pen.fillRect(px, py, s, s);
      pen.strokeStyle = '#A87C40';
      pen.lineWidth = 7;
      pen.strokeRect(px + 3, py + 3, s - 6, s - 6);
      const g = pen.createRadialGradient(px + s / 2, py + s * 0.6, 2, px + s / 2, py + s * 0.6, s * 0.6);
      g.addColorStop(0, '#FFF6DC');
      g.addColorStop(0.3, lit[k]);
      g.addColorStop(1, '#3A1E0C');
      pen.fillStyle = g;
      if (k % 4 === 0) for (const [a, b] of [[0.32, 0.34], [0.68, 0.34], [0.32, 0.7], [0.68, 0.7]]) disc(pen, px + s * a, py + s * b, s * 0.13);
      else if (k % 4 === 1) {
        pen.beginPath();
        pen.arc(px + s / 2, py + s * 0.45, s * 0.26, Math.PI, 0);
        pen.lineTo(px + s * 0.76, py + s * 0.86);
        pen.lineTo(px + s * 0.24, py + s * 0.86);
        pen.fill();
      } else if (k % 4 === 2) for (let i = 0; i < 3; i += 1) pen.fillRect(px + s * (0.17 + i * 0.24), py + s * 0.2, s * 0.17, s * 0.62);
      else disc(pen, px + s / 2, py + s / 2, s * 0.3);
    }
  });
  const lit = light(std('#FFFFFF', { rough: 0.3, metal: 0.2, flat: false, emissive: '#FFFFFF', ei: 0.9 }));
  lit.map = lit.emissiveMap = sides;
  const cells = Array.from({ length: 16 }, (_, k) => k);
  const rooms = [];
  for (let k = 0; k < 15; k += 1) {
    const high = [0.09, 0.14, 0.07, 0.19, 0.11][(k * 7) % 5];
    const shape = box(0.112, high, 0.112);
    const uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      const lid = i >= 8 && i < 16;
      const [u, v] = lid ? [0.06, 0.06] : [uv.getX(i), uv.getY(i)];
      uv.setXY(i, ((k % 4) + u) / 4, 1 - (Math.floor(k / 4) + 1 - v) / 4);
    }
    const mesh = new THREE.Mesh(shape, lit);
    mesh.position.y = high / 2 + 0.004;
    const cap = new THREE.Mesh(k % 3 === 0 ? new THREE.SphereGeometry(0.04, 7, 3, 0, TAU, 0, Math.PI / 2) : k % 3 === 1 ? new THREE.ConeGeometry(0.066, 0.05, 4).rotateY(Math.PI / 4).translate(0, 0.025, 0) : rod(0.012, 0.05, 6).translate(0, 0.025, 0), brass);
    cap.position.y = high / 2;
    mesh.add(cap);
    tray.add(mesh);
    rooms.push({ mesh, cell: k, from: k, base: mesh.position.y });
  }
  const spot = (cell) => [((cell % 4) - 1.5) * pitch, (Math.floor(cell / 4) - 1.5) * pitch];
  const set = (one, k) => {
    const [a, b] = [spot(one.from), spot(one.cell)];
    one.mesh.position.x = a[0] + (b[0] - a[0]) * k;
    one.mesh.position.z = a[1] + (b[1] - a[1]) * k;
  };
  for (const one of rooms) set(one, 1);
  let gap = 15;
  let last = -1;
  let beat = null;
  let sliding = null;
  // The writing that hangs over it, turning.
  const halo = basic('#FFFFFF', { side: THREE.DoubleSide, opacity: 0.9, depthWrite: false });
  halo.map = canvasTex(256, 256, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    gallifreyan(pen, w / 2, h / 2, w * 0.46, '#9CFFE0', 11);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), halo);
  sign.position.set(x, 1.42, z);
  sign.rotation.order = 'YXZ';
  room.add(sign);
  pile.put(brass, hoop(0.225, 0.007, 3, 22), [x, 1.42, z], [0, 0.9, 0]);
  for (const s of [-1, 1]) pile.put(brass, bent([[x + s * 0.225 * Math.cos(0.9), 1.42, z - s * 0.225 * Math.sin(0.9)], [x + s * 0.33 * Math.cos(0.9), 1.2, z - s * 0.33 * Math.sin(0.9)], [x + s * 0.4 * Math.cos(0.9), 0.84, z - s * 0.4 * Math.sin(0.9)]], 0.009, 8), [0, 0, 0]);
  moving.push((t) => {
    sign.rotation.set(0, 0.9, t * 0.12);
    const step = Math.floor(t / 1.6);
    if (step !== beat) {
      beat = step;
      if (sliding) {
        set(sliding, 1);
        sliding.mesh.position.y = sliding.base;
      }
      const near = [gap % 4 ? gap - 1 : -1, gap % 4 < 3 ? gap + 1 : -1, gap - 4, gap + 4].filter((c) => c >= 0 && c < cells.length && c !== last);
      const cell = near[Math.floor(scatter(step * 1.37) * near.length)];
      sliding = rooms.find((one) => one.cell === cell);
      sliding.from = cell;
      sliding.cell = gap;
      last = gap;
      gap = cell;
    }
    const k = Math.min(1, (t / 1.6 - step) * 1.7);
    set(sliding, k * k * (3 - 2 * k));
  });
}

// The bench: an oak top on turned legs, a lamp on a bent arm, and what is being finished under it.
function bench(ctx, { light, pile, dark, brass, bronze, oak, steel, moving }) {
  const { room } = ctx;
  const { x, z, long, deep, top } = BENCH;
  pile.put(oak, box(deep, 0.05, long), [x, top - 0.025, z]);
  pile.put(oak, box(deep - 0.08, 0.13, long - 0.1), [x + 0.02, top - 0.115, z]);
  pile.put(brass, box(0.006, 0.02, long), [x - deep / 2 - 0.002, top - 0.025, z]);
  pile.put(oak, box(deep - 0.12, 0.03, long - 0.16), [x + 0.02, 0.2, z]);
  const leg = lathe([[0.03, 0], [0.036, 0.03], [0.024, 0.07], [0.034, 0.18], [0.034, 0.24], [0.022, 0.3], [0.036, 0.55], [0.024, 0.66], [0.036, 0.72]], 6);
  for (const e of [-1, 1]) for (const s of [-1, 1]) pile.put(oak, leg, [x + s * (deep / 2 - 0.05), 0, z + e * (long / 2 - 0.08)]);
  for (let k = 0; k < 4; k += 1) {
    const at = z + (k - 1.5) * 0.46;
    pile.put(bronze, box(0.012, 0.1, 0.4), [x - deep / 2 + 0.056, top - 0.112, at]);
    pile.put(brass, new THREE.SphereGeometry(0.014, 7, 4), [x - deep / 2 + 0.042, top - 0.112, at]);
  }
  dark.put(x, z, 1.0, 2.5);
  // The lamp.
  const lampAt = [x + 0.12, z + 0.72];
  pile.put(brass, lathe([[0.08, 0], [0.08, 0.012], [0.03, 0.03], [0.012, 0.06]], 14), [lampAt[0], top, lampAt[1]]);
  pile.put(brass, bent([[lampAt[0], top + 0.05, lampAt[1]], [lampAt[0] + 0.03, top + 0.4, lampAt[1]], [x, top + 0.66, z + 0.62], [x - 0.12, top + 0.6, z + 0.46]], 0.009, 14, 5), [0, 0, 0]);
  const shade = [x - 0.13, top + 0.52, z + 0.44];
  const green = light(std('#1E6A4C', { rough: 0.2, flat: false, side: THREE.DoubleSide, emissive: '#1C6A48', ei: 0.5 }));
  pile.put(green, lathe([[0.02, 0.08], [0.05, 0.07], [0.1, 0.02], [0.115, -0.02]], 16), shade);
  pile.put(basic('#FFE6B8'), new THREE.SphereGeometry(0.036, 9, 6), [shade[0], shade[1] - 0.004, shade[2]]);
  // A glass engine: rings turning in rings on a stand.
  const engine = [x + 0.02, top, z + 0.12];
  pile.put(bronze, lathe([[0.09, 0], [0.09, 0.02], [0.03, 0.04], [0.014, 0.08], [0.014, 0.14]], 12), engine);
  const rings = [];
  for (const [r, thick] of [[0.13, 0.008], [0.1, 0.007]]) {
    const mesh = new THREE.Mesh(hoop(r, thick, 3, 20), brass);
    mesh.position.set(engine[0], top + 0.28, engine[2]);
    room.add(mesh);
    rings.push(mesh);
  }
  pile.put(basic('#8CFFD8'), new THREE.IcosahedronGeometry(0.03, 0), [engine[0], top + 0.28, engine[2]]);
  moving.push((t) => {
    rings[0].rotation.set(0.3, t * 0.5, 0);
    rings[1].rotation.set(t * 0.7, 0.4, 0.2);
  });
  // A rack of tubes of what the pods are fed.
  for (const y of [0.05, 0.13]) pile.put(oak, box(0.07, 0.012, 0.36), [x + 0.12, top + y, z - 0.3]);
  for (const e of [-1, 1]) pile.put(oak, box(0.07, 0.15, 0.012), [x + 0.12, top + 0.075, z - 0.3 + e * 0.18]);
  ['#FFB040', '#58F0B8', '#FF6A3C', '#8CD8FF', '#FFD870', '#C08CFF'].forEach((color, k) => {
    const high = 0.07 + 0.07 * scatter(k * 3.3);
    const at = [x + 0.12, 0, z - 0.3 + (k - 2.5) * 0.056];
    const juice = std('#1A1410', { rough: 0.1, flat: false, emissive: color, ei: 0.9 });
    pile.put(light(juice), rod(0.0155, high, 7), [at[0], top + 0.02 + high / 2, at[2]]);
    pile.put(steel, hoop(0.0165, 0.003, 3, 6).rotateX(Math.PI / 2), [at[0], top + 0.19, at[2]]);
  });
  // A vice with a cog in its jaws, and the small things left lying about it.
  const vice = [x - 0.12, z - 0.72];
  pile.put(bronze, box(0.13, 0.05, 0.1), [vice[0], top + 0.025, vice[1]]);
  for (const e of [-1, 1]) pile.put(bronze, box(0.1, 0.1, 0.028), [vice[0], top + 0.09, vice[1] + e * 0.028]);
  pile.put(steel, rod(0.009, 0.2, 7).rotateX(Math.PI / 2), [vice[0], top + 0.06, vice[1] + 0.12]);
  pile.put(steel, rod(0.006, 0.12, 6), [vice[0], top + 0.06, vice[1] + 0.21], [0, 0, 0.6]);
  const cog = (at, turn, r) => {
    pile.put(brass, hoop(r, r * 0.22, 3, 14), at, turn);
    const lay = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn));
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * TAU;
      pile.put(brass, box(r * 0.3, r * 0.36, r * 0.3).applyMatrix4(new THREE.Matrix4().makeRotationZ(-a).setPosition(Math.sin(a) * r * 1.28, Math.cos(a) * r * 1.28, 0)).applyMatrix4(lay), at);
    }
  };
  cog([vice[0], top + 0.2, vice[1]], [0, Math.PI / 2, 0.2], 0.06);
  cog([x - 0.16, top + 0.012, z - 0.45], [Math.PI / 2, 0, 0], 0.04);
  for (const [dx, dz, turn, m] of [[-0.18, 0.05, 0.3, steel], [-0.15, -0.12, -0.5, brass], [-0.2, 0.3, 0.1, steel]]) {
    pile.put(m, rod(0.005, 0.13, 6).rotateX(Math.PI / 2), [x + dx, top + 0.01, z + dz], [0, turn, 0]);
    pile.put(oak, lathe([[0, 0], [0.012, 0.008], [0.013, 0.06], [0.006, 0.075]], 7).rotateX(Math.PI / 2), [x + dx + Math.sin(turn) * 0.065, top + 0.012, z + dz + Math.cos(turn) * 0.065], [0, turn, 0]);
  }
  // An unopened pod in a cradle under the bench, and a crate of caps.
  pile.put(oak, box(0.3, 0.2, 0.4), [x + 0.03, 0.32, z + 0.6]);
  pile.put(bronze, lathe([[0.004, -0.2], [0.07, -0.18], [0.13, -0.08], [0.13, 0.02], [0.08, 0.14], [0.02, 0.2]], 12), [x + 0.02, 0.35, z - 0.1], [Math.PI / 2, 0, 0.4]);
}
