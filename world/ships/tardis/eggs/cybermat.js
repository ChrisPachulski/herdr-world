// A cybermat asleep under the console, half beneath the workbench: a silver creature of eight plates that
// ride over one another, two big dark eyes with lids, a pair of antennae, a ruby lamp between its shoulders, small feet, and small teeth
// it would sooner not mention. First click: its eyes light and it skitters out in fits, round in a loop
// and home. Second: it rears up at the owner, thinks better of it, and turns its back in a huff, with one
// look over its shoulder. Third: it rolls over to be tickled, its tummy panel aglow, tail thumping, and
// purrs. A sonic near makes it shake and hide its head. It carries segment 1 of the key.
import { THREE, canvasTex, mat, metals, worn, lit, sheet, bar, crew, put, group, shade, halo, clockwork, spring, sounds, hash, clamp, mix, ease, bump, back, bounce, TAU } from './craft.js';
import { hide } from './segments.js';

const REST = 0.62;                                  // how it lies, turned a little from the front
const LIFT = 0.024;                                 // the height it rolls about
const BASE = 0.005;                                 // its underside over the floor

// Half its width and its height over the waist, from the tip of its tail to its neck.
const LINE = [[-0.124, 0.0045, 0.004], [-0.112, 0.0095, 0.0075], [-0.099, 0.0128, 0.0105], [-0.083, 0.0178, 0.0145], [-0.065, 0.0242, 0.0195], [-0.045, 0.0318, 0.0255], [-0.022, 0.0392, 0.0318], [0, 0.0432, 0.036], [0.03, 0.041, 0.036], [0.062, 0.0285, 0.027]];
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
  area: 'console',
  place: 'under the console, half beneath the workbench',
  line: 'A cybermat. House-trained, mostly',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const silver = worn('#97A2AE', 0.17, 0.96, 1.4);
    const dark = mat('#14171B', { rough: 0.5, metal: 0.4, shine: 0.9 });
    const brass = metals.brass();
    const mover = group(g, [0, 0, 0], [0, REST, 0]);
    const shadow = shade(mover, 0.044, 0.118, 0.8);
    const roller = group(mover, [0, LIFT, 0]);
    const inner = group(roller, [0, -LIFT, 0]);
    // Each plate hangs on its joint; what is made in the creature's own measure is laid in with "off".
    const bones = {};
    const joint = (name, parent, pivot, from = 0) => { bones[name] = group(parent, [0, 0.012 - (parent === inner ? 0 : 0.012), pivot - from]); return bones[name]; };
    joint('root', inner, PLATES.root[2]);
    [['t1', 'root'], ['body', 't1'], ['chest', 'body'], ['t3', 'root'], ['t4', 't3'], ['t5', 't4'], ['tip', 't5']].forEach(([n, p]) => joint(n, bones[p], PLATES[n][2], PLATES[p][2]));
    joint('head', bones.chest, 0.06, PLATES.chest[2]);
    const screw = new THREE.SphereGeometry(0.0027, 10, 2, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1);
    const slot = new THREE.BoxGeometry(0.0038, 0.0005, 0.0006).translate(0, 0.0014, 0);
    const foot = new THREE.CapsuleGeometry(0.0036, 0.008, 2, 8);
    Object.entries(PLATES).forEach(([name, [front, end, pivot]], n) => {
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
      // A brass keel down its back, and brass screws on either side of it.
      const mid = name === 'tip' ? front - 0.012 : (cut + end + 0.0062) / 2;
      const [w, h] = girth(mid);
      if (name !== 'tip' && name !== 'chest') pile.put(brass, bar([cut - 0.003, mid, end + 0.0075].map((z) => [0, rim(...girth(z), Math.PI / 2)[1] + 0.0002, z]), (v) => 0.0006 + 0.0013 * Math.sin(Math.PI * clamp(v, 0.02, 0.98)), 5, 6), off(0, 0, 0));
      if (name !== 'tip') for (const side of [-1, 1]) for (const lift of w > 0.03 ? [0.42, 1.12] : [0.75]) {
        const a = side > 0 ? lift : Math.PI - lift;
        const [x, y] = rim(w, h, a);
        const lean = Math.atan2(Math.cos(a) / w, Math.sin(a) / h);
        pile.put(brass, screw, off(x, y, mid), [0, 0, -lean]);
        pile.put(dark, slot, off(x, y, mid), [0, hash(n * 3 + side + lift) * 3, -lean, 'ZYX']);
      }
      for (const side of [-1, 1]) for (const z of name === 'tip' || name === 't5' ? [] : [mid]) {
        pile.put(silver, foot, off(side * (w + 0.003), 0.0062, z), [-0.35, 0, side * 0.95]);
      }
      if (name === 'chest') {
        const y = rim(w, h, Math.PI / 2)[1];
        pile.put(brass, new THREE.TorusGeometry(0.0072, 0.0018, 8, 28).rotateX(Math.PI / 2), off(0, y + 0.0006, mid));
        pile.put(dark, new THREE.CylinderGeometry(0.0072, 0.0076, 0.002, 24), off(0, y - 0.0002, mid));
      }
      pile.done();
    });
    // A ruby lamp between its shoulders, which breathes while it sleeps.
    const lampAt = [0, rim(...girth(0.0428), Math.PI / 2)[1] - 0.0115, 0.0428 - PLATES.chest[2]];
    const ruby = lit('#FFFFFF', 1, { map: canvasTex(8, 64, (pen, w, h) => {
      const glow = pen.createLinearGradient(0, 0, 0, h);
      for (const [t, k] of [[0, '#FFF0D8'], [0.22, '#FF9A78'], [0.45, '#FF2E1E'], [0.8, '#A80A08'], [1, '#4A0204']]) glow.addColorStop(t, k);
      pen.fillStyle = glow;
      pen.fillRect(0, 0, w, h);
    }) });
    put(bones.chest, new THREE.SphereGeometry(0.0062, 24, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.8, 1), ruby, lampAt);
    const lampGlow = halo(bones.chest, '#FF3A24', 0.07, [0, lampAt[1] + 0.008, lampAt[2]], 0.3);
    // The head: a round dome with a seam across, a crest, a lip of teeth beneath.
    const head = bones.head;
    const H = (x, y, z) => [x, y - 0.012, z - 0.06];
    const dome = Array.from({ length: 13 }, (_, k) => { const u = Math.sin(((12 - k) / 12) * (Math.PI / 2)); const s = Math.sqrt(Math.max(0, 1 - u ** 3.3)); return [0.072 + 0.049 * u, 0.0428 * s + 0.0001, 0.0345 * s + 0.0001]; });
    const pile = crew(head);
    pile.put(silver, hull([...dome, [0.0712, 0.0414, 0.0334], [0.0704, 0.0414, 0.0334], [0.0696, 0.0428, 0.0346], [0.0625, 0.0412, 0.0336], [0.0605, 0.0414, 0.034], [0.0585, 0.0398, 0.0326], [0.0572, 0.0368, 0.0302], [0.0578, 0.033, 0.028]], 36), H(0, 0, 0));
    pile.put(dark, hull([[0.066, 0.036, 0.029], [0.0585, 0.033, 0.027], [0.0582, 0.01, 0.01]], 24), H(0, 0, 0));
    pile.put(silver, bar([[0, 0.0465, 0.075], [0, 0.0452, 0.088], [0, 0.0405, 0.1005], [0, 0.0315, 0.1125]], (v) => 0.0012 + 0.0013 * Math.sin(Math.PI * clamp(v)), 12, 8), H(0, 0, 0));
    for (let k = 0; k < 9; k += 1) {
      const x = (k - 4) * 0.0047;
      const z = 0.1125 - x * x * 26;
      pile.put(metals.silver(), new THREE.ConeGeometry(0.0024, 0.0064 - Math.abs(k - 4) * 0.0004, 8), H(x, 0.0052, z), [Math.PI, 0, 0]);
    }
    pile.put(dark, bar(Array.from({ length: 7 }, (_, k) => { const x = (k - 3) * 0.0072; return [x, 0.0083, 0.1138 - x * x * 26]; }), 0.0021, 12, 6), H(0, 0, 0));
    // The ball its neck turns on, and a brass plate under its jaw.
    pile.put(dark, new THREE.SphereGeometry(0.02, 18, 8).scale(1.5, 0.96, 1.05), H(0, 0.0215, 0.0575));
    pile.put(brass, sheet(10, 4, (u, v) => { const z = mix(0.0745, 0.1045, v); const w = 0.0425 * Math.sqrt(1 - ((z - 0.072) / 0.049) ** 3.3); const [x, y] = rim(w, w * 0.8, -Math.PI / 2 + (u - 0.5) * 1.7 * Math.sqrt(1 - 0.85 * (2 * v - 1) ** 2)); return [x, y - 0.0005, z]; }, (u, v) => [u, v]), H(0, 0, 0));
    // Rivets round its collar, and three gills cut in either cheek.
    const rivet = new THREE.SphereGeometry(0.0019, 10, 3, 0, TAU, 0, Math.PI / 2).scale(1, 0.6, 1);
    for (let k = 0; k < 9; k += 1) {
      const a = mix(0.2, Math.PI - 0.2, k / 8);
      const [x, y] = rim(0.0427, 0.0346, a);
      pile.put(brass, rivet, H(x, y, 0.0653), [0, 0, -Math.atan2(Math.cos(a) / 0.0427, Math.sin(a) / 0.0346)]);
    }
    for (const side of [-1, 1]) for (let k = 0; k < 3; k += 1) {
      const z = 0.0762 + k * 0.0042;
      const s = Math.sqrt(1 - ((z - 0.072) / 0.049) ** 3.3);
      pile.put(dark, bar(Array.from({ length: 4 }, (_, i) => { const [x, y] = rim(0.0425 * s, 0.0343 * s, 0.12 + i * (0.17 - k * 0.025)); return [x * side, y, z]; }), (v) => 0.0004 + 0.0007 * Math.sin(Math.PI * clamp(v, 0.02, 0.98)), 6, 6), H(0, 0, 0));
    }
    // Its eyes: black glass in a rolled brass rim, a ring of light behind, and a lid each.
    const glassy = mat('#07090C', { rough: 0.06, metal: 0.2, shine: 1.8 });
    const iris = canvasTex(128, 128, (pen, w) => {
      pen.fillStyle = '#000000';
      pen.fillRect(0, 0, w, w);
      const c = w / 2;
      const glow = pen.createRadialGradient(c, c, 0, c, c, c);
      for (const [t, k] of [[0, 'rgba(230,255,255,1)'], [0.2, 'rgba(190,246,255,0.95)'], [0.3, 'rgba(40,120,150,0.35)'], [0.52, 'rgba(70,190,220,0.5)'], [0.68, 'rgba(120,230,250,0.9)'], [0.82, 'rgba(30,90,120,0.3)'], [1, 'rgba(0,0,0,0)']]) glow.addColorStop(t, k);
      pen.fillStyle = glow;
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = 'rgba(0,10,16,0.75)';
      pen.lineWidth = 2;
      for (let k = 0; k < 20; k += 1) { const a = (k / 20) * TAU; pen.beginPath(); pen.moveTo(c + Math.cos(a) * w * 0.2, c + Math.sin(a) * w * 0.2); pen.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); pen.stroke(); }
    });
    const glowing = lit('#FFFFFF', 1, { map: iris, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const cap = sheet(24, 4, (u, v) => { const [a, r] = [u * TAU, v * 0.95]; return [Math.sin(r) * Math.cos(a) * 0.01505, Math.sin(r) * Math.sin(a) * 0.01505, Math.cos(r) * 0.01505]; }, (u, v) => [0.5 + 0.5 * v * Math.cos(u * TAU), 0.5 + 0.5 * v * Math.sin(u * TAU)]);
    cap.index.array.reverse();
    cap.computeVertexNormals();
    const spark = lit('#EAF6FF', 0.9);
    const eyes = [-1, 1].map((side) => {
      const socket = group(head, H(side * 0.0202, 0.0375, 0.0925));
      socket.lookAt(socket.position.clone().add(new THREE.Vector3(side * 0.42, 0.68, 0.62)));
      socket.updateMatrix();
      pile.lay(brass, new THREE.TorusGeometry(0.0154, 0.0019, 6, 32).translate(0, 0, 0.0014), socket.matrix);
      pile.lay(glassy, new THREE.SphereGeometry(0.0148, 28, 6, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), socket.matrix);
      put(socket, cap, glowing);
      const lid = put(socket, new THREE.SphereGeometry(0.0157, 28, 6, 0, TAU, 0, Math.PI / 2), silver);
      // The spark that makes an eye look at one.
      put(socket, new THREE.SphereGeometry(0.0026, 12, 4, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.25), spark, [-0.0045, 0.0035, 0.01395], [-0.25, -0.31, 0]);
      return { socket, lid, shine: halo(socket, '#8FE8FF', 0.085, [0, 0, 0.014], 0) };
    });
    pile.done();
    // Its antennae, each a sprung wire with a bead at the end.
    const feelers = [-1, 1].map((side) => {
      const base = group(head, H(side * 0.0085, 0.0365, 0.1085));
      const p = crew(base);
      p.put(brass, new THREE.CylinderGeometry(0.0022, 0.0034, 0.0042, 16), [0, 0.0008, 0]);
      p.put(silver, bar([[0, 0, 0], [side * 0.004, 0.014, 0.006], [side * 0.0145, 0.025, 0.02], [side * 0.0285, 0.0255, 0.0355]], (v) => 0.0014 - 0.0005 * v, 12, 6), [0, 0, 0]);
      p.put(brass, new THREE.SphereGeometry(0.0036, 16, 9), [side * 0.0285, 0.0255, 0.0355]);
      p.done();
      return { base, side, nod: spring(0, 17, 0.13), sway: spring(0, 14, 0.15) };
    });
    const twitch = (k = 1) => feelers.forEach((f, i) => { f.nod.push((i ? 3.2 : 4.4) * k); f.sway.push((i ? -4 : 2.6) * k); });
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
        // Asleep it still dreams: an antenna, an end of tail.
        if (!play.busy && t > state.idle) { if (state.idle) { twitch(0.35 + 0.4 * hash(t)); if (hash(t * 3) > 0.5) flick.push(4 * (hash(t * 5) - 0.5) + 2); } state.idle = t + 3 + 4 * hash(t * 7); }
        state.wake += ((play.busy || t < state.awakeTill ? 1 : ctx.waiting ? 0.4 : 0) - state.wake) * (1 - Math.exp(-step * (play.busy ? 14 : 1.6)));
        const flicker = 0.93 + 0.07 * Math.sin(t * 13) * Math.sin(t * 7.1);
        glowing.color.setScalar(1.5 * state.wake * flicker + 0.03);
        // The lamp breathes in its sleep, burns when it is up, and winks while someone waits.
        const beat = ctx.waiting ? 0.35 + 0.85 * bump((t * 1.4) % 1) : mix(0.6 + 0.25 * Math.sin(t * 1.5), 1.25 * flicker, state.wake);
        ruby.color.setScalar(beat);
        lampGlow.material.opacity = 0.32 * beat;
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
        head.rotation.set(0.78 * rear + pose.nod + pose.belly * (0.68 + 0.05 * Math.sin(t * 5)) + f * 0.12 - pose.huff * 0.12, bend(0.04, 0.09) + 0.04 * wave(0) + pose.look * 0.56 + f * 0.42 + shake * 0.05, pose.wag * 0.12 * Math.sin(t * 7));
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
          lid.rotation.set(mix(-1.2, Math.PI / 2 - 0.02, shut), 0, 0);
          lid.rotation.z = (k ? 1 : -1) * pose.cross * 0.45;
          shine.material.opacity = 0.34 * state.wake * (1 - shut) * flicker * clamp(1 - Math.abs(pose.roll) * 1.5);
        });
        feelers.forEach(({ base, side, nod, sway }) => {
          nod.to = -f * 1.15 - clamp(rear) * 1.25 + pose.scuttle * -0.35 + 1.3 * Math.min(1, Math.abs(pose.roll) / 1.2);
          base.rotation.set(nod.tick(step) * 0.8 + 0.05 * wave(side), 0, sway.tick(step) * 0.35 - side * 0.03 * Math.sin(t * 1.1 + side));
        });
        const purr = pose.belly * (0.85 + 0.25 * Math.sin(t * 7.5));
        tummy.color.setScalar(0.12 + 2.1 * purr);
        warm.material.opacity = 0.5 * purr;
      },
    };
  },
};
