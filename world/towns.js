// A living world's towns from above, as light: clusters of lamps strung along crooked streets, a
// few of them ringed, thick with light at the heart, strung together along highways. They are
// drawn once, by the graphics card, onto a cube round the world (as terrain.js lays its ground),
// so a town is as fine near a pole as at the equator. terrain.js shows them only on land and only
// by night.
import { THREE } from '../storyboard/rig.js';
import { seeded } from './blender/materials.js';

const TAU = Math.PI * 2;
const ACROSS = 4;                                   // the sheet of plans is this many squares a side
const PLANS = ACROSS * ACROSS - 1;                  // a town plan to a square, the last square kept for the highway
const SQUARE = 512;                                 // pixels a side of each

let sheet = null;

// The town plans, drawn once for every world: white on black, how much light and not a colour.
function plans() {
  if (sheet) return sheet;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ACROSS * SQUARE;
  const g = canvas.getContext('2d');
  const rand = seeded(4711);
  const grey = (a) => `rgba(255,255,255,${a})`;
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = 'lighter';
  const reach = SQUARE * 0.46;
  const lamp = (x, y, size, bright) => {
    if (Math.hypot(x, y) > reach) return;
    g.fillStyle = grey(bright);
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
  };
  for (let k = 0; k < PLANS; k += 1) {
    g.save();
    g.translate(((k % ACROSS) + 0.5) * SQUARE, (Math.floor(k / ACROSS) + 0.5) * SQUARE);
    const squash = 0.55 + rand() * 0.45;             // hemmed in by a coast or a valley: few are round
    g.rotate(rand() * TAU);
    g.scale(1, squash);
    const heart = g.createRadialGradient(0, 0, 0, 0, 0, reach * 0.6);
    heart.addColorStop(0, grey(0.3));
    heart.addColorStop(0.25, grey(0.07));
    heart.addColorStop(1, grey(0));
    g.fillStyle = heart;
    g.fillRect(-reach, -reach, reach * 2, reach * 2);
    // Streets wandering out from the heart, forking as they go, lamps along them and thrown about them.
    const arms = 7 + Math.floor(rand() * 7);
    const streets = Array.from({ length: arms }, (_, i) => ({ x: 0, y: 0, a: ((i + rand() * 0.7) * TAU) / arms, left: 24 + rand() * 40 }));
    while (streets.length) {
      const street = streets.pop();
      while (street.left > 0) {
        street.left -= 1;
        street.a += (rand() - 0.5) * 0.55;
        const step = reach * 0.022;
        street.x += Math.cos(street.a) * step;
        street.y += Math.sin(street.a) * step;
        const out = Math.hypot(street.x, street.y) / reach;
        if (out > 1) break;
        const fade = 1 - 0.75 * out;
        if (rand() < 0.2) lamp(street.x, street.y, 2.6 + rand() * 2.2, fade * (0.6 + rand() * 0.4));
        if (rand() < 0.3) lamp(street.x + (rand() - 0.5) * step * 13, street.y + (rand() - 0.5) * step * 13, 1.8 + rand() * 2.4, fade * (0.35 + rand() * 0.6));
        if (street.left > 8 && rand() < 0.07 && streets.length < 30) streets.push({ x: street.x, y: street.y, a: street.a + (rand() < 0.5 ? -1 : 1) * (0.6 + rand() * 0.7), left: street.left * 0.6 });
      }
    }
    // One town in three has ring roads, none of them whole.
    if (k % 3 === 0) for (let ring = 1; ring <= 4; ring += 1) {
      const from = rand() * TAU;
      g.strokeStyle = grey(0.3 - 0.04 * ring);
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, 0, (reach * (ring + rand() * 0.4)) / 4.6, from, from + 2.6 + rand() * 3.4);
      g.stroke();
    }
    g.restore();
  }
  // The highway: a faint thread across its square with a lamp here and there.
  g.save();
  g.translate((ACROSS - 1) * SQUARE, (ACROSS - 0.5) * SQUARE);
  const thread = g.createLinearGradient(0, -SQUARE * 0.2, 0, SQUARE * 0.2);
  thread.addColorStop(0, grey(0));
  thread.addColorStop(0.5, grey(0.5));
  thread.addColorStop(1, grey(0));
  g.fillStyle = thread;
  g.fillRect(0, -SQUARE * 0.2, SQUARE, SQUARE * 0.4);
  g.restore();
  sheet = new THREE.CanvasTexture(canvas);
  sheet.colorSpace = THREE.NoColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

// Have the plans drawn and handed to the graphics card ahead of a world that needs them.
let warmed = null;
export function warmTowns(renderer) {
  if (warmed === renderer) return;
  warmed = renderer;
  renderer.initTexture(plans());
}

// Where the towns stand and what runs between them, as one lot of flat squares on a globe one
// across: { position, uv, power, count }. Towns gather in regions, a city and its satellites.
export function layTowns(seed) {
  const rand = seeded(seed);
  const position = [];
  const uv = [];
  const power = [];
  const square = (corners, plan, bright) => {
    const x = (plan % ACROSS) / ACROSS;
    const y = 1 - (Math.floor(plan / ACROSS) + 1) / ACROSS;
    const edge = 0.004;
    const [x0, x1, y0, y1] = [x + edge, x + 1 / ACROSS - edge, y + edge, y + 1 / ACROSS - edge];
    for (const [i, u, v] of [[0, x0, y0], [1, x1, y0], [2, x1, y1], [0, x0, y0], [2, x1, y1], [3, x0, y1]]) {
      position.push(corners[i].x, corners[i].y, corners[i].z);
      uv.push(u, v);
      power.push(bright);
    }
  };
  const [east, north] = [new THREE.Vector3(), new THREE.Vector3()];
  const about = (at, turn) => {
    east.set(-at.z, 0, at.x);
    if (east.lengthSq() < 1e-6) east.set(1, 0, 0);
    east.normalize();
    north.crossVectors(at, east);
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    return [east.clone().multiplyScalar(c).addScaledVector(north, s), north.clone().multiplyScalar(c).addScaledVector(east, -s)];
  };
  const cities = [];
  const town = (at, r, bright) => {
    const [a, b] = about(at, rand() * TAU);
    const corner = (i, j) => at.clone().addScaledVector(a, i * r).addScaledVector(b, j * r);
    square([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], Math.floor(rand() * PLANS), bright);
  };
  for (let k = 0; k < 2600; k += 1) {
    const y = rand() * 2 - 1;                        // as thick near the poles as at the equator
    const a = rand() * TAU;
    const flat = Math.sqrt(1 - y * y);
    const at = new THREE.Vector3(Math.cos(a) * flat, y, Math.sin(a) * flat);
    const big = rand() ** 3;
    cities.push(at);
    town(at, 0.012 + 0.022 * big, 0.6 + 0.4 * big);
    const count = 2 + Math.floor(rand() * 6);
    for (let i = 0; i < count; i += 1) {
      const [e, n] = about(at, rand() * TAU);
      const near = at.clone().addScaledVector(e, 0.02 + rand() * 0.07).addScaledVector(n, (rand() - 0.5) * 0.02).normalize();
      town(near, 0.003 + rand() * 0.009, 0.3 + rand() * 0.5);
    }
  }
  // A highway from each city to the one nearest it, and now and then to the next, bending on its way.
  const joined = new Set();
  cities.sort((a, b) => a.y - b.y);                  // so the nearest are looked for close by in the list
  cities.forEach((at, i) => {
    let [first, second] = [{ d: Infinity }, { d: Infinity }];
    for (const way of [-1, 1]) for (let j = i + way; j >= 0 && j < cities.length && (cities[j].y - at.y) ** 2 < second.d; j += way) {
      const d = at.distanceToSquared(cities[j]);
      if (d < first.d) [first, second] = [{ j, d }, first];
      else if (d < second.d) second = { j, d };
    }
    for (const { j, d } of rand() < 0.4 ? [first, second] : [first]) {
      const key = Math.min(i, j) + '/' + Math.max(i, j);
      if (joined.has(key)) continue;
      joined.add(key);
      const to = cities[j];
      const side = new THREE.Vector3().crossVectors(at, to).normalize();
      const bend = (rand() - 0.5) * Math.sqrt(d) * 0.3;
      const point = (t, off) => at.clone().lerp(to, t).normalize().addScaledVector(side, bend * 4 * t * (1 - t) + off);
      const parts = 6;
      for (let p = 0; p < parts; p += 1) square([point(p / parts, -0.0011), point((p + 1) / parts, -0.0011), point((p + 1) / parts, 0.0011), point(p / parts, 0.0011)], PLANS, 0.19);
    }
  });
  return { position: new Float32Array(position), uv: new Float32Array(uv), power: new Float32Array(power), count: power.length };
}

// Draw a world's towns onto a cube, `size` pixels a side of each face, one byte a pixel.
export function bakeTowns(renderer, seed, size = 2048) {
  const { position, uv, power } = layTowns(seed);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('power', new THREE.BufferAttribute(power, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { plans: { value: plans() } },
    vertexShader: 'attribute float power; varying vec2 vUv; varying float vPower; void main() { vUv = uv; vPower = power; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D plans; varying vec2 vUv; varying float vPower; void main() { gl_FragColor = vec4(texture2D(plans, vUv, -0.7).r * vPower * 1.5, 0.0, 0.0, 1.0); }',
    blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const room = new THREE.Scene();
  room.add(mesh);
  const target = new THREE.WebGLCubeRenderTarget(size, { format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: false });
  const clear = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor('#000000', 1);
  new THREE.CubeCamera(0.1, 10, target).update(renderer, room);
  renderer.setClearColor(clear, alpha);
  geometry.dispose();
  material.dispose();
  return target;
}
