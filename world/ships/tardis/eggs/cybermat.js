// A cybermat asleep under the workbench. A heavy helmet and hooked teeth, a pair of mesh eyes,
// and three red vents on each flank. First click: its eyes light and it skitters out in fits, round in a loop
// and home. Second: it rears up at the owner, thinks better of it, and turns its back in a huff, with one
// look over its shoulder. Third: it rolls over to be tickled, its tummy panel aglow, tail thumping, and
// purrs. A sonic near makes it shake and hide its head. It carries segment 1 of the key.
import { THREE, canvasTex, mat, worn, lit, sheet, bar, crew, put, group, shade, halo, clockwork, spring, sounds, hash, clamp, mix, ease, bump, back, bounce, TAU } from './craft.js';
import { hide } from './segments.js';

const REST = 0.62;                                  // how it lies, turned a little from the front
const LIFT = 0.024;                                 // the height it rolls about
const BASE = 0.005;                                 // its underside over the floor

// Half its width and its height over the waist, from the tip of its tail to its neck.
const LINE = [
  [-0.124, 0.006, 0.005], [-0.1, 0.016, 0.012], [-0.08, 0.023, 0.018],
  [-0.056, 0.03, 0.024], [-0.023, 0.036, 0.03], [0, 0.039, 0.034],
  [0.03, 0.041, 0.036], [0.062, 0.034, 0.032],
];
function girth(z) {
  let k = 0;
  while (k < LINE.length - 2 && z > LINE[k + 1][0]) k += 1;
  const [a, b] = [LINE[k], LINE[k + 1]];
  const p = clamp((z - a[0]) / (b[0] - a[0]));
  return [mix(a[1], b[1], p), mix(a[2], b[2], p)];
}
const under = (w) => 0.0075 * Math.min(1, w / 0.03);
// A point on a ring of half width w and height h, a from 0 at its right side, up over its back.
const rim = (w, h, a) => { const b = under(w); return [Math.cos(a) * w, BASE + b + Math.sin(a) * (Math.sin(a) > 0 ? h : b)]; };
// A skin over rings [z, w, h] from the front to the back.
const hull = (rings, sides = 32) => sheet(sides, rings.length - 1, (u, v) => {
  const [z, w, h] = rings[Math.round(v * (rings.length - 1))];
  return [...rim(w, h, -Math.PI / 2 - u * TAU), z];
}, (u, v) => [u * 1.6, rings[Math.round(v * (rings.length - 1))][0] * 12], true);

// The plates: where each begins and ends, and the joint it turns on. The third from the front of the tail
// stays on the floor; those before it rise from it and those behind it trail.
const PLATES = {
  root: [-0.021, -0.048, -0.035], t1: [0.003, -0.025, -0.023], body: [0.033, -0.001, 0.001], chest: [0.063, 0.029, 0.031],
  t3: [-0.044, -0.068, -0.046], t4: [-0.064, -0.086, -0.066], t5: [-0.082, -0.102, -0.084], tip: [-0.098, -0.124, -0.1],
};

// The way it runs: out, round and home, as places and headings by the length of it.
const way = (() => {
  const c = new THREE.CatmullRomCurve3([[0, 0], [0, 0.13], [0.035, 0.235], [0.115, 0.25], [0.17, 0.165], [0.165, 0.045], [0.135, -0.055], [0.075, -0.112], [0.012, -0.085]].map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const n = 160;
  const long = c.getLength();
  const at = Array.from({ length: n + 1 }, (_, k) => c.getPointAt(k / n));
  const turn = [];
  for (let k = 0; k <= n; k += 1) {
    const d = c.getTangentAt((k % n) / n);
    let a = Math.atan2(d.x, d.z);
    if (k) while (a < turn[k - 1] - Math.PI) a += TAU;
    if (k) while (a > turn[k - 1] + Math.PI) a -= TAU;
    turn.push(a);
  }
  const first = turn[0];
  const read = (list, s, of) => { const x = clamp(s / long) * n; const k = Math.min(n - 1, Math.floor(x)); return mix(of(list[k]), of(list[k + 1]), x - k); };
  return { long, x: (s) => read(at, s, (p) => p.x), z: (s) => read(at, s, (p) => p.z), turn: (s) => read(turn, s, (a) => a - first) };
})();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export default {
  id: 'cybermat',
  line: 'A cybermat. House-trained, mostly',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const silver = worn('#5E5E62', 0.42, 0.86, 3);
    silver.envMapIntensity = 0.72;
    const steel = worn('#85868A', 0.36, 0.88, 3);
    steel.envMapIntensity = 0.82;
    const dark = mat('#14171B', { rough: 0.5, metal: 0.4, shine: 0.9 });

    const mover = group(g, [0, 0, 0], [0, REST, 0]);
    const shadow = shade(mover, 0.048, 0.128, 0.8);
    const roller = group(mover, [0, LIFT, 0]);
    const inner = group(roller, [0, -LIFT, 0]);
    // Each plate hangs on its joint; what is made in the creature's own measure is laid in with "off".
    const bones = {};
    const joint = (name, parent, pivot, from = 0) => { bones[name] = group(parent, [0, 0.012 - (parent === inner ? 0 : 0.012), pivot - from]); return bones[name]; };
    joint('root', inner, PLATES.root[2]);
    [['t1', 'root'], ['body', 't1'], ['chest', 'body'], ['t3', 'root'], ['t4', 't3'], ['t5', 't4'], ['tip', 't5']].forEach(([n, p]) => joint(n, bones[p], PLATES[n][2], PLATES[p][2]));
    joint('head', bones.chest, 0.06, PLATES.chest[2]);
    // One breathing circuit feeds the ribbed lenses down both sides.
    const ruby = lit('#FFFFFF', 1, { side: THREE.DoubleSide, map: canvasTex(64, 128, (pen, w, h) => {
      const glow = pen.createLinearGradient(0, 0, w, 0);
      for (const [t, k] of [[0, '#67000B'], [0.18, '#FF1524'], [0.5, '#FF9B8A'], [0.82, '#FF2430'], [1, '#77020C']]) glow.addColorStop(t, k);
      pen.fillStyle = glow;
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 4; k += 1) {
        pen.fillStyle = 'rgba(255,220,203,0.6)';
        pen.fillRect(21, k * 32 + 7, 22, 10);
        pen.fillStyle = 'rgba(96,0,8,0.45)';
        pen.fillRect(0, k * 32 + 26, w, 6);
      }
    }) });
    const lamps = [];
    Object.entries(PLATES).forEach(([name, [front, end, pivot]]) => {
      const pile = crew(bones[name]);
      const off = (x, y, z) => [x, y - 0.012, z - pivot];
      const ring = (z, k, fat = 0) => { const [w, h] = girth(z); return [z, w * k + fat, h * k + fat]; };
      const lip = name === 'tip' ? [ring(end + 0.004, 1), ring(end + 0.0015, 0.8), ring(end, 0.45), ring(end - 0.0006, 0.05)]
        : [ring(end + 0.0062, 1), ring(end + 0.0052, 1, 0.0011), ring(end + 0.0034, 1, 0.0018), ring(end + 0.0012, 1, 0.0014), ring(end, 1, -0.0002), ring(end + 0.0004, 1, -0.0016)];
      const cut = front - (name === 'chest' ? 0.0145 : name === 'tip' ? 0.006 : 0.009);           // where its silver starts, clear of the dark joint
      const rings = [ring(cut + 0.0004, 0.86), ring(cut, 0.95), ring(cut - 0.001, 0.985), ring(cut - 0.003, 1), ...lip];
      pile.put(silver, hull(rings, 28), off(0, 0, 0));
      // The bellows between it and the next, seen when it bends.
      pile.put(dark, hull([ring(front + 0.004, 0.6), ring(front + 0.003, 0.82), ring(front - 0.003, 0.9), ring(front - 0.0055, 0.84), ring(cut + 0.0008, 0.92), ring(cut - 0.002, 0.88), ...(name === 'tip' ? [] : [ring(end + 0.004, 0.9), ring(end + 0.0008, 0.3)])], 16), off(0, 0, 0));
      // Its underside is dark, each plate edged with its own silver.
      if (name !== 'tip') pile.put(dark, sheet(12, 2, (u, v) => { const z = mix(front - 0.0055, end + 0.0072, v); const [w0, h0] = girth(z); const [x, y] = rim(w0, h0, -Math.PI / 2 + (0.5 - u) * 1.75); return [x, y - 0.0005, z]; }, (u, v) => [u, 1 - v]), off(0, 0, 0));
      if (['body', 't1', 'root'].includes(name)) {
        const mid = (cut + end + 0.005) / 2;
        const flank = (side, u, v, pad) => {
          const z = mid + (u - 0.5) * (0.012 + pad) * (1 - 0.43 * (2 * v - 1) ** 8);
          const [w, h] = girth(z);
          const [x, y] = rim(w + 0.002 - pad / 3, h + 0.002 - pad / 3, mix(-0.32, 1.04, v));
          return off(x * side, y, z);
        };
        for (const side of [-1, 1]) {
          pile.put(dark, sheet(4, 12, (u, v) => flank(side, side < 0 ? u : 1 - u, v, 0.003)));
          pile.put(ruby, sheet(4, 12, (u, v) => flank(side, u, v, 0)));
          lamps.push(halo(bones[name], '#FF1520', 0.08, flank(side, 0.5, 0.5, 0), 0.3));
        }
      }
      pile.done();
    });

    // Sections through the helmet in millimetres, from the neck to the rolled lip.
    // The lip slopes back at the brow so the throat is visible from above.
    const head = bones.head;
    const pile = crew(head);
    const H = (x, y, z) => [x / 1000, (y - 12) / 1000, (z - 60) / 1000];
    const helmet = (material, sections, start = 0, sweep = TAU) => {
      pile.put(material, sheet(40, sections.length - 1, (u, v) => {
        const [z, w, top, bottom, rake = 0] = sections[Math.round(v * (sections.length - 1))];
        const a = start + u * sweep;
        const s = Math.sin(a);
        return H(w * Math.cos(a), (top + bottom + s * (top - bottom)) / 2, z - s * rake);
      }, (u, v) => [u * sweep / TAU, v], sweep === TAU));
    };
    helmet(dark, [[49, 30, 41, 6], [58, 38, 48, 5], [78, 39, 49, 4], [104, 32, 44, 4, 8]]);
    helmet(steel, [
      [55, 32, 45, 6], [57, 38, 49, 5], [63, 40, 51, 4], [65, 40, 51, 4],
      [66, 38, 49, 5], [69, 38, 49, 5], [70, 41, 54, 4], [80, 42, 56, 3],
      [92, 42, 55, 2, 2], [104, 40.5, 51, 1.5, 6], [111, 38.5, 48, 1, 9],
      [113, 37.5, 47, 1, 10], [113, 34, 44, 3.5, 10],
    ]);
    // A second casting sweeps over the first and hangs before the mouth as a heavy brow, dark beneath.
    helmet(dark, [[78, 42, 56, 5], [100, 41.5, 53, 3, 5], [111, 39, 49, 2, 10]], 0, Math.PI);
    helmet(steel, [[70, 39, 54, 3], [72, 43, 58, 3], [83, 44, 60, 3],
      [96, 44, 59, 3, 2], [105, 43.5, 57.5, 3, 3], [107, 45.5, 60, 3, 3], [114, 44.5, 57.5, 3, 4], [116, 43, 55, 3, 4],
      [115, 40, 51, 3, 4], [106, 38.5, 48.5, 3, 5]], 0.16, Math.PI - 0.32);
    // The crest is folded back over a recessed, dark neck.
    // Close the sides of the overhang, turning its edge down into the casting.
    const crest = [[50, 8, 60, 54], [52, 10, 63, 54], [57, 13, 65, 53],
      [66, 14, 65, 52], [73, 13, 64, 54], [82, 11, 61, 56], [90, 6, 58, 55]];
    const ridge = [[-1, 0], [-1, 0.68], [-0.92, 0.86], [-0.72, 0.94], [0, 1],
      [0.72, 0.94], [0.92, 0.86], [1, 0.68], [1, 0], [-1, 0]];
    pile.put(steel, sheet(ridge.length - 1, crest.length - 1, (u, v) => {
      const [z, w, top, bottom] = crest[Math.round((1 - v) * (crest.length - 1))];
      const [x, y] = ridge[Math.round(u * (ridge.length - 1))];
      return H(w * x, mix(bottom, top, y), z);
    }));
    pile.put(dark, new THREE.BoxGeometry(0.016, 0.005, 0.003), H(0, 56.4, 51));
    for (const side of [-1, 1]) {
      pile.put(dark, bar([H(41 * side, 33, 75), H(42.5 * side, 33, 86), H(42 * side, 32, 98),
        H(39.5 * side, 31, 108)], (v) => 0.0007 + 0.0016 * Math.sin(Math.PI * v), 9, 5));
    }
    const gum = lit('#FFFFFF', 1, { map: canvasTex(128, 64, (pen, w, h) => {
      const depth = pen.createLinearGradient(0, 0, 0, h);
      depth.addColorStop(0, '#0D070D');
      depth.addColorStop(0.38, '#2B1019');
      depth.addColorStop(0.64, '#50202A');
      depth.addColorStop(1, '#251016');
      pen.fillStyle = depth;
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 8; k += 1) {
        pen.fillStyle = 'rgba(18,5,10,0.3)';
        pen.fillRect(k * 16, 0, 6, h);
      }
    }) });
    const enamel = mat('#C6B798', { rough: 0.27, shine: 0.55, metal: 0.08, tinted: true });
    helmet(gum, [[113, 34, 44, 3.5, 10], [114, 32, 43, 4.5, 10], [111, 30, 40, 7, 10],
      [103, 26, 37, 10, 10], [101, 22, 36, 12, 10], [99, 16, 34, 14, 8]]);
    helmet(lit('#0B070D', 1), [[99, 16, 34, 14, 8], [98, 0, 24, 24]]);
    // The two banks of lower teeth twitch independently.
    const jaws = [-1, 1].map((side) => {
      const base = group(head, H(0, 9, 119));
      const teeth = crew(base);
      for (const upper of [true, false]) for (let i = 0; i < 4; i += 1) {
        const a = 0.14 + i * 0.31 + (upper ? 0.02 : 0) + (hash(i + 8 * side + (upper ? 0 : 40)) - 0.5) * 0.2;
        const sign = upper ? 1 : -1;
        const x = side * 31 * Math.sin(a);
        const y = 24 + sign * 18 * Math.cos(a);
        const z = 111 - sign * 9 * Math.cos(a);
        // Long and short by turns, no two sides alike.
        const len = (upper ? [13, 21, 9, 15] : [8, 17, 13, 7])[i] + 4 * (hash(side * 3 + i * 4) - 0.5);
        const fang = bar([H(x, y, z), H(x * 0.95, y - sign * len * 0.42, z + (upper ? 3 : 0)),
          H(x * 0.8 - side * 1.3 + 5 * (hash(i * 9 + side + sign) - 0.5), y - sign * len, z + (upper ? 1 : -5))], (v) => 0.0029 * (1 - v ** 1.7) + 0.00008, 7, 8);
        // Shadow from the lip across the root of each tooth.
        const colors = [];
        for (let j = 0; j <= 7; j += 1) for (let k = 0; k <= 8; k += 1) {
          const value = 0.16 + 0.74 * Math.sin(j / 8 * Math.PI * 0.85);
          colors.push(value, value, value);
        }
        fang.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        if (upper) pile.put(enamel, fang);
        else teeth.put(enamel, fang.translate(-base.position.x, -base.position.y, -base.position.z));
      }
      teeth.done();
      return { base, side, nod: spring(0, 17, 0.13), sway: spring(0, 14, 0.15) };
    });
    const twitch = (k = 1) => jaws.forEach((f, i) => { f.nod.push((i ? 3.2 : 4.4) * k); f.sway.push((i ? -4 : 2.6) * k); });

    // Flat black mesh. A shutter crosses the grille when it blinks.
    const mesh = canvasTex(128, 128, (pen, w) => {
      pen.fillStyle = '#030508';
      pen.fillRect(0, 0, w, w);
      pen.fillStyle = '#262930';
      for (let y = 0; y < w; y += 8) for (let x = 0; x < w; x += 8) pen.fillRect(x + (y % 16 ? 4 : 0), y, 5, 3);
    });
    const grille = mat('#FFFFFF', { rough: 0.94, map: mesh, shine: 0.1 });
    const glowing = lit('#98E4FF', 1, { map: mesh, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const eyes = [-1, 1].map((side) => {
      const socket = group(head, H(side * 32.6, 51.5, 85));
      socket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(side * 0.59, 0.8, 0.1).normalize());
      put(socket, new THREE.CylinderGeometry(0.011, 0.014, 0.005, 28).rotateX(Math.PI / 2), steel, [0, 0, -0.0025]);
      put(socket, new THREE.BoxGeometry(0.0045, 0.0026, 0.005), dark, [side * 0.011, -0.002, -0.0026]);
      put(socket, new THREE.CircleGeometry(0.0108, 28), grille, [0, 0, 0.0001]);
      put(socket, new THREE.CircleGeometry(0.0107, 28), glowing, [0, 0, 0.00025]);
      const lid = put(socket, new THREE.CircleGeometry(0.011, 28), silver, [0, 0, 0.0004]);
      for (let i = 0; i < 3; i += 1) {
        const a = 0.28 + i * 0.12;
        pile.put(silver, new THREE.BoxGeometry(0.002, 0.0014, 0.01), H(side * 40 * Math.cos(a), 27 + 23 * Math.sin(a), 62), [0, 0, side * a]);
      }
      return { lid, shine: halo(socket, '#8FE8FF', 0.067, [0, 0, 0.003], 0) };
    });
    pile.done();
    // Its tummy: a panel of small lamps about a dial, let into the plate.
    const tummyMap = canvasTex(256, 256, (pen, w) => {
      pen.fillStyle = '#241508';
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = '#8A8F92';
      pen.lineWidth = 12;
      pen.strokeRect(6, 6, w - 12, w - 12);
      for (let j = 0; j < 6; j += 1) for (let i = 0; i < 6; i += 1) {
        const [x, y] = [48 + i * 32, 48 + j * 32];
        if (Math.hypot(x - 128, y - 128) < 58) continue;
        const l = pen.createRadialGradient(x, y, 0, x, y, 13);
        l.addColorStop(0, '#FFF6D8'); l.addColorStop(0.45, (i + j) % 3 ? '#FFB347' : '#FF7A4A'); l.addColorStop(1, 'rgba(60,24,6,0)');
        pen.fillStyle = l;
        pen.fillRect(x - 14, y - 14, 28, 28);
      }
      const d = pen.createRadialGradient(128, 128, 0, 128, 128, 50);
      d.addColorStop(0, '#FFFFF0'); d.addColorStop(0.5, '#FFD27A'); d.addColorStop(0.9, '#E8812E'); d.addColorStop(1, '#4A2208');
      pen.fillStyle = d;
      pen.beginPath(); pen.arc(128, 128, 50, 0, TAU); pen.fill();
      pen.strokeStyle = '#5A2A0A';
      pen.lineWidth = 4;
      for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; pen.beginPath(); pen.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34); pen.lineTo(128 + Math.cos(a) * 47, 128 + Math.sin(a) * 47); pen.stroke(); }
    });
    const tummy = lit('#FFFFFF', 0.12, { map: tummyMap });
    for (const [name, from, to] of [['chest', 0.056, 0.0375], ['body', 0.0262, 0.0072], ['t1', -0.0035, -0.0172]]) put(bones[name], sheet(14, 1, (u, v) => { const z = mix(from, to, v); const [w, h] = girth(z); const [x, y] = rim(w, h, -Math.PI / 2 + (0.5 - u) * 1.2); return [x, y - 0.012 - 0.0011, z - PLATES[name][2]]; }, (u, v) => [u, 1 - v]), tummy);
    const warm = halo(bones.body, '#FFA24A', 0.2, [0, -0.026, 0.015], 0);

    const hidden = hide(1, g, [0.02, 0.052, 0.03]);
    // How it stands now; every move ends where it began.
    const pose = { run: 0, hand: 1, turn: 0, rear: 0, roll: 0, rock: 0, look: 0, nod: 0, hop: 0, lid: 0, cross: 0, curl: 0, wag: 0, thump: 0, wake: 0, belly: 0, huff: 0, scuttle: 0 };
    const flick = spring(0, 15, 0.2);
    const fear = spring(0, 7, 0.75);
    const state = { count: 0, wake: 0, awakeTill: -1, idle: 0, cold: false };
    const move = (key, to, seconds, wait, how = ease) => { let from = null; play.go(seconds, (p) => { from ??= pose[key]; pose[key] = p === 1 ? to : mix(from, to, how(p)); }, wait); };
    const patter = (at, len, level = 0.02) => { for (let k = 0; k * 0.034 < len; k += 1) { sounds.click(at + k * 0.034 + 0.008 * hash(k), level * (0.6 + 0.6 * hash(k * 3)), 2300 + 1500 * hash(k * 7)); if (k % 4 === 0) sounds.struck(1500 + 500 * hash(k), { at: at + k * 0.034, of: 'tin', len: 0.1, level: level * 0.3 }); } };
    const chirp = (at, f, to, level = 0.03, len = 0.12) => sounds.tone(f, { at, to, len, level, wave: 'triangle', vib: [38, 60], band: 4200 });

    const skitter = () => {
      pose.hand = state.count % 6 > 3 ? -1 : 1;
      twitch();
      chirp(0.05, 900, 1700);
      chirp(0.2, 1300, 2300);
      play.at(0.32, () => twitch(-0.7));
      for (const [from, to, share] of [[0.5, 1.0, 0.27], [1.25, 1.6, 0.43], [1.95, 2.7, 0.76], [2.9, 3.65, 1]]) {
        move('run', share, to - from, from, (p) => 1 - (1 - p) ** 2.2 * (1 - 0.25 * bump(p)));
        play.go(to - from, (p) => { pose.scuttle = bump(p) ** 0.5; }, from);
        patter(from, to - from);
      }
      // Where it stops it looks about.
      move('look', 0.5, 0.12, 1.03, back); move('look', 0, 0.14, 1.17);
      move('look', -0.55, 0.14, 1.63, back); move('look', 0.3, 0.12, 1.8); move('look', 0, 0.1, 1.94);
      play.at(1.05, () => { twitch(0.8); chirp(0, 1800, 1400, 0.02, 0.07); });
      play.at(1.68, () => { twitch(-0.9); chirp(0, 1500, 2100, 0.02, 0.07); });
      play.at(3.66, () => { pose.run = 0; flick.push(9); twitch(1.1); chirp(0.05, 1200, 2400, 0.03, 0.18); });
      play.go(0.5, () => {}, 3.7);
    };
    const bluster = (ctx) => {
      const to = wrap(Math.atan2(ctx.eye.x, ctx.eye.z) - REST);
      move('turn', to, 0.4, 0.05); patter(0.05, 0.35, 0.015);
      move('rear', -0.12, 0.2, 0.3);
      move('cross', 1, 0.2, 0.3);
      move('rear', 1, 0.42, 0.5, back);
      sounds.air(900, { at: 0.5, to: 3600, len: 0.5, level: 0.04, q: 1.6 });
      sounds.tone(150, { at: 0.52, to: 310, len: 0.6, level: 0.05, wave: 'sawtooth', vib: [27, 26], band: 900 });
      sounds.ratchet(9, 0.05, { at: 1.0, level: 0.03, f: 3600 });
      play.at(0.6, () => twitch(-1.3));
      play.go(1.0, (p) => { pose.nod = Math.sin(p * TAU * 4) * 0.09 * bump(p); }, 0.95);
      // It takes in the size of them. Oh.
      move('cross', 0, 0.2, 2.0);
      move('nod', -0.32, 0.3, 2.0);
      move('lid', 1, 0.07, 2.35); move('lid', 0, 0.09, 2.44); move('lid', 1, 0.07, 2.6); move('lid', 0, 0.09, 2.69);
      chirp(2.4, 1500, 800, 0.03, 0.22);
      move('nod', 0, 0.3, 2.85);
      move('rear', 0, 0.38, 2.85, bounce);
      sounds.thud(3.0, 0.07, 130); sounds.struck(620, { at: 3.0, of: 'tin', len: 0.4, level: 0.03 });
      // Its back, then, and its opinion.
      move('turn', to + Math.PI * 0.55, 0.3, 3.3); patter(3.3, 0.28, 0.015);
      move('turn', to + Math.PI, 0.32, 3.68); patter(3.68, 0.28, 0.015);
      move('lid', 0.62, 0.2, 3.4);
      play.go(0.8, (p) => { pose.huff = bump(p); }, 4.1);
      sounds.air(1500, { at: 4.4, to: 420, len: 0.42, level: 0.06, q: 0.8, attack: 0.05 });
      play.at(4.15, () => flick.push(16)); play.at(4.75, () => flick.push(-15));
      sounds.click(4.2, 0.03, 1400); sounds.click(4.8, 0.03, 1400);
      move('look', 1, 0.45, 5.2); move('lid', 0.2, 0.2, 5.4);
      move('look', 0, 0.16, 6.2); move('lid', 0.62, 0.1, 6.2);
      chirp(6.2, 1100, 700, 0.025, 0.1);
      move('turn', 0, 0.75, 6.75); patter(6.75, 0.7, 0.012);
      move('lid', 0, 0.3, 7.2);
    };
    const tickle = () => {
      chirp(0, 1000, 1500, 0.03, 0.14);
      move('rock', 0.16, 0.22, 0.05); move('rock', 0, 0.3, 0.27);
      const over = state.count % 6 > 3 ? -Math.PI : Math.PI;
      move('roll', -over * 0.07, 0.22, 0.05);
      move('roll', over, 0.62, 0.28, back);
      sounds.air(500, { at: 0.3, to: 1100, len: 0.3, level: 0.03 });
      sounds.struck(420, { at: 0.72, of: 'tin', len: 0.4, level: 0.045 }); sounds.thud(0.72, 0.06, 140);
      move('belly', 1, 0.5, 0.75);
      move('lid', 0.42, 0.3, 1.0);
      play.go(3.6, (p) => { const k = Math.min(1, p * 8, (1 - p) * 8); pose.wag = k; pose.thump = k * Math.abs(Math.sin(p * 3.6 * Math.PI * 2.5)); pose.hop = k; }, 1.0);
      for (let k = 0; k < 9; k += 1) { sounds.thud(1.2 + k * 0.4, 0.045, 150); sounds.click(1.2 + k * 0.4, 0.02, 1500); }
      sounds.ratchet(78, 0.045, { at: 1.1, level: 0.011, f: 420 });
      for (const at of [1.1, 2.3, 3.5]) sounds.tone(66, { at, to: at > 3 ? 58 : 74, len: 1.15, level: 0.05, wave: 'triangle', attack: 0.3, vib: [22, 9], band: 420 });
      [1.5, 1.68, 2.7, 2.86, 3.02].forEach((at, k) => chirp(at, 1500 + k * 120, 2300 + k * 90, 0.018, 0.09));
      move('belly', 0, 0.5, 4.75);
      move('lid', 0, 0.2, 4.7);
      move('roll', 0, 0.55, 4.85, back);
      sounds.thud(5.22, 0.06, 140); sounds.struck(560, { at: 5.22, of: 'tin', len: 0.3, level: 0.03 });
      play.at(5.35, () => { flick.push(10); twitch(1); chirp(0.05, 1500, 2500, 0.025, 0.12); });
      play.go(0.4, () => {}, 5.4);
    };

    return {
      group: g,
      line: (ctx) => (ctx?.sonic && !play.busy ? 'It does not care for sonics' : ['A cybermat. House-trained, mostly', 'It thinks it is much bigger', 'Its tummy is unguarded', 'It would like that again'][state.count === 0 ? 0 : [3, 1, 2][state.count % 3]]),
      click(part, ctx) {
        if (play.busy || hidden.busy) return;
        if (hidden.click(ctx)) { twitch(1.4); flick.push(12); return; }
        state.count += 1;
        state.awakeTill = ctx.t + 14;
        const n = (state.count - 1) % 3;
        if (n === 0) skitter(); else if (n === 1) bluster(ctx); else tickle();
      },
      frame(t, dt, ctx) {
        play.tick(t);
        hidden.frame(t, dt, ctx);
        const step = Math.min(dt, 0.1);
        const scared = Boolean(ctx.sonic) && !play.busy;
        if (scared && !state.cold) { twitch(-1.2); chirp(0, 2200, 900, 0.025, 0.25); sounds.ratchet(14, 0.05, { level: 0.014, f: 2900, at: 0.15 }); }
        state.cold = scared;
        fear.to = scared ? 1 : ctx.phase === 'launch' && !play.busy ? 0.45 : 0;      // nor does it care for take-off
        const f = clamp(fear.tick(step), 0, 1.1);
        const shake = f * Math.sin(t * 52) * (0.6 + 0.4 * Math.sin(t * 3.1));
        // While someone in the ship waits on the owner, its eyes stay a little open to it.
        // Asleep it still dreams: a jaw, an end of tail.
        if (!play.busy && t > state.idle) { if (state.idle) { twitch(0.35 + 0.4 * hash(t)); if (hash(t * 3) > 0.5) flick.push(4 * (hash(t * 5) - 0.5) + 2); } state.idle = t + 3 + 4 * hash(t * 7); }
        state.wake += ((play.busy || t < state.awakeTill ? 1 : ctx.waiting ? 0.4 : 0) - state.wake) * (1 - Math.exp(-step * (play.busy ? 14 : 1.6)));
        const flicker = 0.93 + 0.07 * Math.sin(t * 13) * Math.sin(t * 7.1);
        glowing.color.setScalar(26 * state.wake * flicker);
        // The lamp breathes in its sleep, burns when it is up, and winks while someone waits.
        const beat = ctx.waiting ? 0.35 + 0.85 * bump((t * 1.4) % 1) : mix(0.6 + 0.25 * Math.sin(t * 1.5), 1.25 * flicker, state.wake);
        ruby.color.setScalar(1.48 * beat);
        for (const lamp of lamps) lamp.material.opacity = 0.56 * beat;
        // Its place on the floor, and the bend of its back along the way it has come.
        const s = pose.run * way.long;
        const heading = way.turn(s) * pose.hand;
        const [px, pz] = [way.x(s) * pose.hand, way.z(s)];
        const [c, d] = [Math.cos(REST), Math.sin(REST)];
        mover.position.set(px * c + pz * d + shake * 0.0007, 0, -px * d + pz * c);
        mover.rotation.y = REST + pose.turn + heading;
        const bend = (from, to) => (pose.run > 0 ? (way.turn(s + to) - way.turn(s + from)) * pose.hand * 0.85 : 0);
        const wave = (k) => Math.sin(t * 46 - k * 1.3) * pose.scuttle;
        const rear = pose.rear;
        const settle = Math.sin(t * 5.2) * 0.02 * clamp(rear);
        bones.root.position.y = 0.012 + Math.abs(wave(4)) * 0.0012;
        bones.t1.rotation.set(-0.3 * rear + settle, bend(-0.035, -0.02) + 0.03 * wave(3) + pose.look * 0.1 + f * 0.12, 0);
        bones.body.rotation.set(-0.46 * rear, bend(-0.02, 0.012) + 0.03 * wave(2) + pose.look * 0.2 + f * 0.3, 0);
        bones.chest.rotation.set(-0.42 * rear + settle + f * 0.05 + pose.belly * 0.14, bend(0.012, 0.04) + 0.03 * wave(1) + pose.look * 0.36 + f * 0.4, 0);
        head.rotation.set(-0.10 + 0.78 * rear + pose.nod + pose.belly * (0.68 + 0.05 * Math.sin(t * 5)) + f * 0.12 - pose.huff * 0.12, bend(0.04, 0.09) + 0.04 * wave(0) + pose.look * 0.56 + f * 0.42 + shake * 0.05, pose.wag * 0.12 * Math.sin(t * 7));
        const lash = flick.tick(step);
        const wag = pose.wag * Math.sin(t * 15.7) * 0.24 + lash * 0.22;
        const tail = [['t3', -0.05], ['t4', -0.07], ['t5', -0.09], ['tip', -0.115]];
        tail.forEach(([name, z], k) => {
          const last = k ? tail[k - 1][1] : -0.035;
          // On its back "down" is up, so the thump goes the other way.
          bones[name].rotation.set(pose.thump * 0.13 - 0.012 * k * pose.huff, bend(last, z) + 0.04 * wave(5 + k) + wag * (0.5 + 0.35 * k) - f * 0.2, 0);
        });
        const puff = 1 + 0.1 * pose.huff + (state.wake < 0.5 ? 0.006 * Math.sin(t * 1.5) : 0);
        bones.body.scale.set(puff, puff, 1);
        roller.rotation.set(pose.rock * Math.sin(t * 9) + pose.wag * 0.045 * Math.sin(t * 6), 0, pose.roll + pose.wag * 0.13 * Math.sin(t * 8.3) + shake * 0.018);
        roller.position.y = LIFT + 0.019 * Math.abs(Math.sin(pose.roll)) + 0.022 * bump(Math.abs(pose.roll) / Math.PI) + pose.wag * 0.0035 * Math.abs(Math.sin(t * 8.3));
        shadow.material.opacity = 0.8 - 0.25 * clamp(rear) - 0.2 * Math.abs(Math.sin(pose.roll));
        const blink = !play.busy && state.wake > 0.5 && t % 4.3 < 0.16 ? 1 : 0;
        eyes.forEach(({ lid, shine }, k) => {
          const shut = clamp(Math.max(pose.lid, blink, f * 0.96, pose.cross * 0.17));
          lid.visible = shut > 0.005;
          lid.scale.y = Math.max(0.001, shut);
          lid.position.y = 0.011 * (1 - shut);
          lid.rotation.z = (k ? 1 : -1) * pose.cross * 0.45;
          shine.material.opacity = 0.34 * state.wake * (1 - shut) * flicker * clamp(1 - Math.abs(pose.roll) * 1.5);
        });
        jaws.forEach(({ base, side, nod, sway }) => {
          nod.to = -f * 1.15 - clamp(rear) * 1.25 + pose.scuttle * -0.35 + 1.3 * Math.min(1, Math.abs(pose.roll) / 1.2);
          base.rotation.set(nod.tick(step) * 0.17 + 0.025 * wave(side), 0, sway.tick(step) * 0.07);
        });
        const purr = pose.belly * (0.85 + 0.25 * Math.sin(t * 7.5));
        tummy.color.setScalar(0.12 + 2.1 * purr);
        warm.material.opacity = 0.5 * purr;
      },
    };
  },
};
