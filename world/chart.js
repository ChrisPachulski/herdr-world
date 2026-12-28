// The system chart on the stores' face, over the doorway: the hangar's whole solar system drawn
// from above, live, so anyone walking down the lane sees where the hangar is and what lies
// either side of it. The sun in the middle, each world on its orbit where it is right now,
// the belt, the giant the hangar goes round marked as here, and which way the red companion
// lies. Beside it, the worlds by name and what each is like, and how to find them among the
// stars. Orbits are spaced by the logarithm of their size so the inner worlds do not crowd.
import { THREE, text, fitFont } from '../storyboard/rig.js';
import { displayTexture } from './displays.js';
import { T, FACE } from './deck.js';
import { steelwork } from './wall.js';
import { roundedBox } from '../storyboard/wear/round.js';
import { WORLDS, BELT, COMPANION, SUN_NAME, helio, homeAt } from './sky.js';
import { TAU, seeded } from './heavens.js';

export const CHART = { w: 34, h: 14 };              // metres
const PX = [1700, 700];
const LEGEND = [
  [SUN_NAME, '#FFE6CC', 'The sun, a yellow-white star'],
  ['EMBER', null, 'Molten, closest in'],
  ['SHROUD', null, 'Wrapped in bright cloud'],
  ['VERDANCE', null, 'Living: oceans, towns lit at night, one moon'],
  ['OCHRE', null, 'Desert world'],
  ['THE BELT', '#BBAA90', 'Rocks between Ochre and Halcyon'],
  ['HALCYON', null, 'Ringed giant, four moons. The hangar orbits it'],
  ['GLACIER', null, 'Ringed ice giant'],
  ['ABYSS', null, 'Storm giant'],
  ['RIME', null, 'Frozen dwarf, farthest out'],
  [COMPANION.name, COMPANION.color, 'Red companion star, far beyond'],
];

const radius = (a, R) => R * (0.14 + (0.86 * Math.log(a / 0.25)) / Math.log(17.5 / 0.25));

function draw(g, seconds, sunAtOf, year) {
  const sunAt = sunAtOf(seconds);
  const [W, H] = PX;
  g.fillStyle = T.wallBg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = T.wallScan;
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  g.strokeStyle = T.lineDim;
  g.lineWidth = 3;
  g.strokeRect(6, 6, W - 12, H - 12);

  // The diagram: the sun's path seen from above.
  const cx = 400;
  const cy = H / 2;
  const R = 300;
  const where = (p) => [cx + (p[0] / Math.hypot(p[0], p[2])) * radius(Math.hypot(p[0], p[2]), R), cy - (p[2] / Math.hypot(p[0], p[2])) * radius(Math.hypot(p[0], p[2]), R)];
  const sun = g.createRadialGradient(cx, cy, 0, cx, cy, 34);
  sun.addColorStop(0, 'rgba(255,240,220,1)');
  sun.addColorStop(0.35, 'rgba(255,214,160,0.75)');
  sun.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = sun;
  g.beginPath();
  g.arc(cx, cy, 34, 0, TAU);
  g.fill();
  // The belt.
  const rand = seeded(91);
  g.fillStyle = 'rgba(187,170,144,0.55)';
  for (let i = 0; i < 360; i += 1) {
    const rock = { a: BELT.from + (BELT.to - BELT.from) * rand(), at: rand() * TAU, lean: 0 };
    const [x, y] = where(helio(rock, seconds, year));
    g.fillRect(x - 1, y - 1, 2, 2);
  }
  const home = homeAt(sunAt);
  // Labels go where they overlap nothing already drawn: right of the dot, else left, below, above.
  const taken = [];
  const place = (words, x, y, size, font) => {
    g.font = font;
    const w = g.measureText(words).width + words.length * 2;
    const tries = [[x + size + 6, y + 7], [x - size - 6 - w, y + 7], [x - w / 2, y + size + 24], [x - w / 2, y - size - 8]];
    for (const [lx, ly] of tries) {
      const box = [lx - 2, ly - 22, lx + w + 2, ly + 4];
      if (box[0] < 20 || box[2] > 780) continue;
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box);
      return [lx, ly];
    }
    return tries[0];
  };
  // Every world's dot first, so no label is laid over a dot drawn after it.
  const spots = WORLDS.map((world) => {
    const [x, y] = where(world.home ? home : helio(world, seconds, year));
    const size = world.home ? 11 : world.a > 5 ? 9 : 7;
    taken.push([x - size - 2, y - size - 2, x + size + 2, y + size + 2]);
    return { x, y, size };
  });
  WORLDS.forEach((world, i) => {
    const r = radius(world.a, R);
    g.strokeStyle = world.home ? 'rgba(255,182,39,0.7)' : T.lineDim;
    g.lineWidth = world.home ? 3 : 1.5;
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.stroke();
    const { x, y, size } = spots[i];
    g.fillStyle = world.home ? T.amber : world.color;
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    if (world.ring || world.home) {
      g.strokeStyle = world.home ? T.amber : world.color;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, size * 2, size * 0.7, -0.3, 0, TAU);
      g.stroke();
    }
    if (!world.home) {
      const font = `600 22px ${FACE}`;
      const [lx, ly] = place(world.name, x, y, size, font);
      text(g, world.name, lx, ly, { font, color: T.wallSub, align: 'left', track: '2px' });
    }
    if (world.home) {
      // The leader runs toward the diagram's middle, so the words stay inside it.
      const out = x > cx ? -1 : 1;
      const up = y > cy ? -1 : 1;
      const words = 'HALCYON: YOU ARE HERE';
      const font = `700 26px ${FACE}`;
      g.font = font;
      const w = g.measureText(words).width + words.length * 3;
      const ex = x + out * 60;
      const ey = y + up * 40;
      g.strokeStyle = T.amber;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + out * (size + 8), y + up * 4);
      g.lineTo(ex, ey);
      g.lineTo(ex + out * 24, ey);
      g.stroke();
      const lx = out > 0 ? ex + 30 : ex - 30 - w;
      const ly = ey + 8;
      taken.push([lx - 4, ly - 26, lx + w + 4, ly + 6]);
      g.fillStyle = 'rgba(7,10,15,0.85)';
      g.fillRect(lx - 6, ly - 28, w + 12, 36);
      text(g, words, lx, ly, { font, color: T.amber, align: 'left', track: '3px' });
    }
  });
  // The companion: an arrow at the rim toward where it lies.
  const lc = sunAtOf(0) + COMPANION.lambda;          // its longitude, fixed among the stars
  const ax = cx + Math.cos(lc) * (R + 26);
  const ay = cy - Math.sin(lc) * (R + 26);
  g.save();
  g.translate(ax, ay);
  g.rotate(-lc);
  g.fillStyle = COMPANION.color;
  g.beginPath();
  g.moveTo(16, 0);
  g.lineTo(-8, -10);
  g.lineTo(-8, 10);
  g.closePath();
  g.fill();
  g.restore();

  // The legend.
  const lx = 860;
  text(g, 'THE LANTERN SYSTEM', lx, 92, { font: fitFont(g, 'THE LANTERN SYSTEM', 760, 64, FACE, 700, 6), color: T.wallInk, align: 'left', track: '6px' });
  text(g, 'The hangar orbits Halcyon, fifth world from the sun', lx, 132, { font: `500 26px ${FACE}`, color: T.wallSub, align: 'left', track: '1px' });
  const top = 186;
  const row = 40;
  LEGEND.forEach(([name, colour, about], i) => {
    const world = WORLDS.find((item) => item.name === name);
    const y = top + i * row;
    const here = name === 'HALCYON';
    g.fillStyle = here ? T.amber : colour ?? world?.color ?? T.wallSub;
    g.beginPath();
    g.arc(lx + 10, y - 8, 7, 0, TAU);
    g.fill();
    text(g, name, lx + 30, y, { font: `700 26px ${FACE}`, color: here ? T.amber : T.wallInk, align: 'left', track: '3px' });
    text(g, about, lx + 210, y, { font: `500 24px ${FACE}`, color: here ? T.amber : T.wallSub, align: 'left', track: '1px' });
  });
  text(g, 'To find a world in the sky: it keeps to the sun\'s path, never twinkles,', lx, H - 64, { font: `500 22px ${FACE}`, color: T.wallSub, align: 'left', track: '1px' });
  text(g, 'and creeps along against the stars from one minute to the next.', lx, H - 36, { font: `500 22px ${FACE}`, color: T.wallSub, align: 'left', track: '1px' });
  return where(home);
}

// The chart's frame, middle at its own origin: lengths of rounded steel butted end to end round the
// screen, 0.4 metres of each showing past its edge and the rest behind it.
function bezel() {
  const [wide, high, bar] = [CHART.w + 0.8, CHART.h + 0.8, 0.7];
  const parts = [];
  const length = (w, h, x, y) => parts.push({ geometry: roundedBox(w, h, 0.4, 0.06, 2), matrix: new THREE.Matrix4().makeTranslation(x, y, 0), shade: 0.8 });
  const [across, up] = [8, 3];
  const tall = high - bar * 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i < across; i += 1) length(wide / across, bar, ((i + 0.5) / across - 0.5) * wide, side * (high - bar) / 2);
    for (let i = 0; i < up; i += 1) length(bar, tall / up, side * (wide - bar) / 2, ((i + 0.5) / up - 0.5) * tall);
  }
  return steelwork(parts);
}

// Hang the chart at (x, y, z) facing -z; `sunAt(seconds)` is the sun's longitude from space.js.
export function buildChart(parent, { x, y, z, sunAt, year }) {
  let shownAt = Date.now() / 1000;
  let home;
  const paint = (g) => { home = draw(g, shownAt, sunAt, year); };
  const map = displayTexture(PX[0], PX[1], paint);
  const g = map.image.getContext('2d');
  const pulse = new THREE.Vector4(home[0], home[1], 17, 0);
  const material = new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false });
  // Animate the locator on the face each frame without repainting the map and legend.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.chartPulse = { value: pulse };
    shader.fragmentShader = 'uniform vec4 chartPulse;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 chartPixel = vec2(vMapUv.x, 1.0 - vMapUv.y) * vec2(${PX[0]}.0, ${PX[1]}.0);
      float distanceToRing = length(chartPixel - chartPulse.xy) - chartPulse.z;
      float aa = max(fwidth(distanceToRing) * 0.5, 0.5);
      float line = smoothstep(-1.5 - aa, -1.5 + aa, distanceToRing) - smoothstep(1.5 - aa, 1.5 + aa, distanceToRing);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.468, 0.0203), line * chartPulse.w);
    `);
  };
  const panel = new THREE.Group();
  parent.add(panel);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(CHART.w, CHART.h), material);
  screen.position.set(x, y, z);
  screen.rotation.y = Math.PI;
  screen.name = 'system chart';
  panel.add(screen);
  const frame = bezel();
  frame.position.set(x, y, z + 0.25);
  panel.add(frame);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(CHART.w + 0.8, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: T.holo, fog: false, toneMapped: false }));
  lip.position.set(x, y + CHART.h / 2 + 0.46, z);
  panel.add(lip);
  return {
    object: panel,
    tick(seconds) {
      if (Math.abs(seconds - shownAt) >= 1) {
        shownAt = seconds;
        paint(g);
        map.needsUpdate = true;
      }
      const phase = (seconds % 2) / 2;
      pulse.set(home[0], home[1], 17 + phase * 26, (1 - phase) * 0.9);
    },
  };
}
