// The box everything in the universe is afraid of, small enough to stub a toe on. A cube of dark stone
// bound in bronze, its front a lock of three rings, each cut in two and turned out of line. Each click
// brings one half home: the outer ring grinds round and green light runs in the carving; the second
// turns against it and the corner bolts draw; the disc turns, dust falls and the light goes white; then
// it parts down the middle, and out over the floor on its own small stage comes a comfortable chair with
// a mirror behind it, and whoever opened the box is in the mirror. A fifth click and it is shut, lock by
// lock, and hums. While somebody aboard waits for an answer its light knocks twice, from inside.
import { THREE, mat, metals, ownSkin, skins, lathe, cut, shape, circle, block, plump, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, dataTex, reliefOf, cloud, scratch, gallifreyan, ring, disc, crew, lit, hash, mix, ease, back, bump, bounce, clamp, TAU, LOW, worn, join } from './craft.js';

const S = 0.19;                                     // the whole cube
const H = S / 2;
const FACE_AT = 0.0885;                             // where its stone faces lie, inside the bronze edges
const RINGS = [[0.0595, 0.0775], [0.0405, 0.0585], [0, 0.0395]];
const OUT_OF_LINE = [2.15, -1.25, 1.75];            // how far each is turned while it is locked

// The carving of a face, all in one ink: script in the rings, rays between, circles in the corners.
function carve(pen, w, ink, wide = 1) {
  const px = w / S;
  const c = w / 2;
  wide *= w / 512;
  pen.strokeStyle = pen.fillStyle = ink;
  const line = (a, r0, r1, thick) => { pen.lineWidth = thick * wide; pen.beginPath(); pen.moveTo(c + Math.cos(a) * r0 * px, c + Math.sin(a) * r0 * px); pen.lineTo(c + Math.cos(a) * r1 * px, c + Math.sin(a) * r1 * px); pen.stroke(); };
  const round = (r, thick) => { pen.lineWidth = thick * wide; ring(pen, c, c, r * px); };
  // The outer ring: a sentence of small words, with a rule either side.
  round(0.0755, 2.2); round(0.0618, 2.2);
  for (let k = 0; k < 14; k += 1) {
    const a = (k / 14) * TAU + 0.11;
    const [x, y, r] = [c + Math.cos(a) * 0.0687 * px, c + Math.sin(a) * 0.0687 * px, (0.0037 + 0.0016 * hash(k * 3)) * px];
    pen.lineWidth = 2 * wide;
    ring(pen, x, y, r);
    if (k % 3) disc(pen, x, y, r * 0.38 * wide); else ring(pen, x, y, r * 0.45);
    for (const s of [-1, 1]) line(a + s * 0.17 + 0.03 * hash(k), 0.0635, 0.0735 - 0.004 * hash(k + s), 1.6);
  }
  // The second ring: rays, broken by bigger words.
  round(0.0566, 2.2); round(0.0425, 2.2);
  for (let k = 0; k < 48; k += 1) if (k % 6 > 1) line((k / 48) * TAU, 0.0445 + 0.003 * (k % 2), 0.0548, 1.7);
  for (let k = 0; k < 8; k += 1) {
    const a = ((k * 6 + 0.5) / 48) * TAU;
    const [x, y] = [c + Math.cos(a) * 0.0497 * px, c + Math.sin(a) * 0.0497 * px];
    pen.lineWidth = 2.2 * wide;
    ring(pen, x, y, 0.0053 * px);
    disc(pen, x + (hash(k) - 0.5) * 0.003 * px, y, 0.0017 * px * wide);
  }
  // The disc in the middle: one great word.
  gallifreyan(pen, c, c, 0.0345 * px, ink, 4);
  for (let k = 0; k < 32; k += 1) line((k / 32) * TAU, 0.0352, 0.0375, 1.6);
  // The corners, with rays running to them out of the rings.
  for (let k = 0; k < 4; k += 1) {
    const a = ((k + 0.5) / 4) * TAU;
    for (const s of [-0.16, -0.08, 0, 0.08, 0.16]) line(a + s, 0.0815, s ? 0.094 : 0.098, 1.9);
  }
}
const byPlace = (g) => { const [p, uv] = [g.attributes.position, g.attributes.uv]; for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) / S + 0.5, p.getY(i) / S + 0.5); return g; };
// Half a ring, or half the disc, its cut edge upright at x = 0.
function half(r0, r1, side, thick) {
  const b = 0.0011;
  const s = new THREE.Shape();
  s.absarc(0, 0, r1 - b, -Math.PI / 2, Math.PI / 2, false);
  if (r0) s.absarc(0, 0, r0 + b, Math.PI / 2, -Math.PI / 2, true);
  const g = byPlace(new THREE.ExtrudeGeometry(s, { depth: thick - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 18 }).translate(b + 0.0003, 0, b));
  return side > 0 ? g : byPlace(g.rotateZ(Math.PI));
}

export default {
  id: 'pandorica',
  area: 'console',
  place: 'under the console, on the floor by the stacked crates',
  line: 'Do not open. No, really',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    shade(g, 0.1, 0.1, 0.85);
    const cube = group(g);
    const box = group(cube, [0, H, 0]);
    const bronze = worn('#6A5234', 0.42, 0.92, 2.2);
    const bright = metals.oldBrass();
    const iron = metals.iron();
    // Its stone: one face's picture, relief and light, worn by all six.
    const N = 512;
    const face = canvasTex(N, N, (pen, w, h) => {
      pen.fillStyle = '#4C4741';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 22, 'rgba(14,11,10,', 0.6, 3);
      cloud(pen, w, h, 12, 'rgba(130,100,62,', 0.34, 8);
      cloud(pen, w, h, 9, 'rgba(62,104,86,', 0.3, 21);
      for (let k = 0; k < 600; k += 1) { pen.fillStyle = hash(k) > 0.5 ? 'rgba(20,16,14,0.4)' : 'rgba(190,176,150,0.22)'; disc(pen, hash(k * 1.7) * w, hash(k * 3.3) * h, 0.4 + 1.3 * hash(k * 5.1)); }
      for (let k = 0; k < 70; k += 1) scratch(pen, w, h, k + 9, 'rgba(210,190,150,0.13)');
      pen.save(); pen.translate(-1, -1.4); carve(pen, w, 'rgba(206,176,122,0.42)', 1.3); pen.restore();
      carve(pen, w, 'rgba(14,10,8,0.95)', 1.15);
    });
    const relief = reliefOf(384, 384, (pen, w, h) => {
      pen.fillStyle = '#B0B0B0';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 12, 'rgba(60,60,60,', 0.4, 5);
      for (let k = 0; k < 300; k += 1) { pen.fillStyle = 'rgba(50,50,50,0.35)'; disc(pen, hash(k * 1.7) * w, hash(k * 3.3) * h, 0.6 + 1.6 * hash(k * 5.1)); }
      carve(pen, w, '#303030', 1.5);
    }, 2.6);
    const glowing = dataTex(N, N, (pen, w, h) => { pen.fillStyle = '#000000'; pen.fillRect(0, 0, w, h); carve(pen, w, 'rgba(255,255,255,0.35)', 2.1); carve(pen, w, '#FFFFFF', 0.8); });
    const stone = () => { const m = mat('#FFFFFF', { map: face, relief, deep: 1.1, rough: 0.58, metal: 0.3, shine: 0.85 }); m.emissive.set('#000000'); m.emissiveMap = glowing; m.emissiveIntensity = 1; return m; };
    const sides = stone();
    sides.roughness = 0.8;
    sides.color.set('#A8A29C');
    if (!LOW) sides.envMapIntensity = 0.5;
    const locks = RINGS.map(() => stone());

    // The five plain faces, and the front with a round doorway through it.
    const slab = () => byPlace(cut(shape([[-H + 0.004, -H + 0.004], [H - 0.004, -H + 0.004], [H - 0.004, H - 0.004], [-H + 0.004, H - 0.004]]), 0.009, 0.0008, 2));
    const pile = crew(box);
    for (const turn of [[0, Math.PI / 2, 0], [0, -Math.PI / 2, 0], [0, Math.PI, 0], [-Math.PI / 2, 0, 0], [Math.PI / 2, 0, 0]]) {
      const e = new THREE.Euler(...turn);
      const at = new THREE.Vector3(0, 0, FACE_AT - 0.009).applyEuler(e);
      pile.put(sides, slab(), at.toArray(), turn);
      // Proud rims round the rings of each face.
      if (turn[0] <= 0 && turn[1] !== Math.PI) for (const r of [0.0785, 0.04]) pile.put(bronze, new THREE.TorusGeometry(r, 0.0012, 4, r > 0.05 ? 48 : 34), new THREE.Vector3(0, 0, FACE_AT).applyEuler(e).toArray(), turn);
    }
    pile.put(sides, byPlace(cut(shape([[-H + 0.004, -H + 0.004], [H - 0.004, -H + 0.004], [H - 0.004, H - 0.004], [-H + 0.004, H - 0.004]], [circle(0.0795)]), 0.012, 0.0008, 26)), [0, 0, FACE_AT - 0.012]);
    pile.put(bronze, new THREE.TorusGeometry(0.0798, 0.0016, 6, 52), [0, 0, FACE_AT + 0.0002]);
    // The bronze that binds its edges, and the blocks at its corners.
    const T = 0.0105;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const [p, q] = [a * (H - T / 2), b * (H - T / 2)];
      pile.put(bronze, block(S - T, T * 0.86, T * 0.86, 0.0014), [0, p, q]);
      pile.put(bronze, block(T * 0.86, S - T, T * 0.86, 0.0014), [p, 0, q]);
      pile.put(bronze, block(T * 0.86, T * 0.86, S - T, 0.0014), [p, q, 0]);
      for (const c of [-1, 1]) pile.put(iron, block(0.021, 0.021, 0.021, 0.003), [a * (H - 0.0105), b * (H - 0.0105), c * (H - 0.0105)]);
    }
    // A boss on each corner of the faces one sees; the front four are the bolts, and draw.
    const domed = (n, fine) => lathe([[0.0088, 0], [0.0088, 0.0014, 1], [0.0082, 0.002, 1], [0.0066, 0.0022, 1], [0.0062, 0.0038], [0.0038, 0.0053], [0, 0.0057]], n, fine).rotateX(Math.PI / 2);
    const boss = domed(12, 1);
    for (const turn of [[0, Math.PI / 2, 0], [0, -Math.PI / 2, 0], [-Math.PI / 2, 0, 0]]) for (const a of [-1, 1]) for (const b of [-1, 1]) {
      pile.put(bronze, boss, new THREE.Vector3(a * (H - 0.0105), b * (H - 0.0105), H - 0.0004).applyEuler(new THREE.Euler(...turn)).toArray(), turn);
    }
    pile.done();
    const head = join([domed(26, 1), new THREE.CylinderGeometry(0.0052, 0.0052, 0.024, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.0119), ...[0, 1].map((k) => new THREE.TorusGeometry(0.0053, 0.0006, 4, 14).translate(0, 0, -0.004 - k * 0.004)), block(0.0085, 0.0015, 0.0012, 0.0003).translate(0, 0, 0.0056)]);
    const bolts = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => {
      const bolt = group(box, [a * (H - 0.0105), b * (H - 0.0105), H - 0.0004]);
      put(bolt, head, metals.brass());
      return bolt;
    });

    // What is inside: a small bright room, its stage, the chair and the mirror.
    const room = lit('#FFFFFF', 1, { side: THREE.BackSide, map: canvasTex(64, 128, (pen, w, h) => { const s = pen.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#FFF6E0'); s.addColorStop(0.6, '#F0CE98'); s.addColorStop(1, '#8A6238'); pen.fillStyle = s; pen.fillRect(0, 0, w, h); }) });
    const within = put(box, new THREE.BoxGeometry(0.158, 0.158, 0.1465), room, [0, 0, -0.00025]);
    within.raycast = () => {};
    const stage = group(box, [0, -0.0655, -0.012]);
    const boards = ownSkin(skins.walnut, { rough: 0.7, strength: 1.2, tile: 0.05 }, '#8A6048');
    if (!LOW) boards.envMapIntensity = 0.3;
    put(box, block(0.076, 0.0125, 0.128, 0.0015), boards, [0, -0.0728, 0]);
    const fixed = crew(stage);
    fixed.put(boards, block(0.082, 0.005, 0.088, 0.0012), [0, 0.0025, 0]);
    fixed.put(bright, block(0.084, 0.0016, 0.09, 0.0006), [0, 0.0008, 0]);
    const cloth = ownSkin(skins.linen, { rough: 0.9, strength: 1.6, tile: 0.03 }, '#643426');
    if (!LOW) cloth.envMapIntensity = 0.7;
    if (LOW) cloth.emissive.set('#7E4A3C').multiplyScalar(0.25);
    const chair = group(stage, [0, 0.005, 0.012]);
    const soft = crew(chair);
    soft.put(cloth, block(0.046, 0.012, 0.04, 0.003), [0, 0.0135, 0]);
    soft.put(cloth, plump(0.036, 0.034, 0.0135, 8, 2).rotateX(-Math.PI / 2), [0, 0.0235, 0.003]);
    soft.put(cloth, plump(0.042, 0.046, 0.0135, 9, 5), [0, 0.0395, -0.0165], [-0.16, 0, 0]);
    for (const s of [-1, 1]) {
      soft.put(cloth, block(0.0085, 0.022, 0.039, 0.003), [s * 0.0225, 0.0195, 0.0005]);
      soft.put(cloth, new THREE.CylinderGeometry(0.0056, 0.0056, 0.04, 20).rotateX(Math.PI / 2), [s * 0.0232, 0.031, 0.001]);
      soft.put(bright, new THREE.SphereGeometry(0.0024, 14, 8).scale(1, 1, 0.5), [s * 0.0232, 0.031, 0.0212]);
      for (const z of [-0.014, 0.016]) soft.put(boards, new THREE.CylinderGeometry(0.0026, 0.0017, 0.0085, 14), [s * 0.0185, 0.004, z]);
    }
    soft.done();
    // The mirror stands behind it on two posts. Whoever looks is a shape in it that moves as they do.
    const glassFace = canvasTex(256, 256, (pen, w, h) => {
      const s = pen.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h / 2, w * 0.62);
      s.addColorStop(0, '#FFFFFF'); s.addColorStop(0.6, '#EAF4F2'); s.addColorStop(1, '#A8C4C4');
      pen.fillStyle = s;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#2A2422';
      pen.beginPath(); pen.ellipse(w / 2, h * 0.44, w * 0.105, h * 0.14, 0, 0, TAU); pen.fill();
      pen.fillRect(w * 0.455, h * 0.52, w * 0.09, h * 0.14);
      pen.beginPath(); pen.moveTo(w * 0.24, h); pen.bezierCurveTo(w * 0.24, h * 0.68, w * 0.36, h * 0.65, w * 0.46, h * 0.62); pen.lineTo(w * 0.54, h * 0.62); pen.bezierCurveTo(w * 0.64, h * 0.65, w * 0.76, h * 0.68, w * 0.76, h); pen.fill();
    });
    const mirror = group(stage, [0, 0.079, -0.029]);
    put(mirror, new THREE.CircleGeometry(0.031, 48), lit('#FFFFFF', 1, { map: glassFace }), [0, 0, 0.0012]);
    fixed.put(bright, new THREE.TorusGeometry(0.0318, 0.0024, 6, 40), [0, 0.079, -0.029]);
    fixed.put(boards, new THREE.CircleGeometry(0.0318, 32).rotateY(Math.PI), [0, 0.079, -0.029]);
    for (const s of [-1, 1]) {
      fixed.put(bright, new THREE.CylinderGeometry(0.0014, 0.0022, 0.076, 12), [s * 0.037, 0.043, -0.029]);
      fixed.put(bright, new THREE.SphereGeometry(0.0029, 14, 8), [s * 0.037, 0.0805, -0.029]);
    }
    fixed.done();

    // The doors: the three half rings each side, hung at the doorway's edge.
    const hinge = 0.0785;
    const doors = [-1, 1].map((side) => {
      const leaf = group(box, [side * hinge, 0, FACE_AT - 0.006]);
      put(leaf, join([-0.0125, 0, 0.0125].map((y) => new THREE.CylinderGeometry(0.0028, 0.0028, 0.0115, 16).translate(0, y, 0.005))), bright);
      const halves = RINGS.map(([r0, r1], k) => {
        const turn = group(leaf, [-side * hinge, 0, -0.006 + k * 0.0012]);
        put(turn, half(r0, r1, side, 0.013), locks[k]);
        put(turn, new THREE.TorusGeometry(r1 - 0.0011, 0.0009, 5, 23, Math.PI - 0.03).rotateZ(side > 0 ? -Math.PI / 2 + 0.015 : Math.PI / 2 + 0.015), bright, [side * 0.0004, 0, 0.013]);
        return turn;
      });
      return { leaf, halves, side };
    });

    // Its light on the floor, in the doorway and down the seam; and its dust.
    const pool = put(g, new THREE.PlaneGeometry(0.42, 0.34).rotateX(-Math.PI / 2), lit('#FFE2AC', 1, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(128, 128, (pen, w, h) => {
      pen.fillStyle = '#000000'; pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 26; k += 1) { const s = pen.createLinearGradient(0, 0, 0, h * (0.55 + 0.017 * k)); s.addColorStop(0, 'rgba(255,255,255,0.075)'); s.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = s; const e = 0.3 * w * (1 - k / 40); pen.beginPath(); pen.moveTo(w / 2 - w * 0.17, 0); pen.lineTo(w / 2 + w * 0.17, 0); pen.lineTo(w / 2 + w * 0.17 + e, h); pen.lineTo(w / 2 - w * 0.17 - e, h); pen.fill(); }
    }) }), [0, 0.002, H + 0.168]);
    pool.raycast = () => {};
    const blaze = halo(box, '#FFE8C0', 0.3, [0, 0, H + 0.004], 0);
    const dust = motes(g, 90, '#D8C6A8', { additive: false });
    const state = { step: 0, turn: [0, 0, 0], bolt: 0, open: 0, out: 0, green: 0.12, light: [0, 0, 0], white: 0, dust: -1, smug: 0, seen: 0 };
    const jolt = spring(0, 34, 0.24);
    const lean = [spring(0, 5, 0.8), spring(0, 5, 0.8)];
    const tint = { green: new THREE.Color('#3CFF9A'), white: new THREE.Color('#FFF2D4'), now: new THREE.Color() };

    // One ring grinds home, sticks, and drops into line.
    const grind = (k, seconds, f) => {
      const n = Math.round(seconds / 0.09);
      sounds.air(180, { len: seconds, level: 0.09, q: 0.8, attack: 0.2, kind: 'lowpass' });
      sounds.air(620, { to: 420, len: seconds, level: 0.03, q: 2.5, attack: 0.2 });
      sounds.ratchet(n, 0.09, { level: 0.014, f: 900 });
      sounds.thud(seconds, 0.17, f);
      sounds.struck(f * 2.6, { at: seconds, len: 0.9, level: 0.03, of: 'tin' });
      play.go(seconds, (p) => { const q = clamp((p - 0.08) / 0.92); state.turn[k] = p < 0.08 ? -0.02 * bump(p / 0.08) : ease(q) + 0.012 * Math.sin(q * 40) * (1 - q); });
      play.at(seconds, () => jolt.push(0.09));
    };
    const light = (k, wait, seconds = 0.7) => play.go(seconds, (p) => { state.light[k] = ease(p) + 0.9 * bump(p); }, wait);

    return {
      group: g,
      line: () => ['Do not open. No, really', 'One lock down. It is only a box', 'Two. The bolts have opinions', 'Three. Last chance to be sensible', 'Oh. It is only you'][state.step],
      click(part, ctx) {
        if (play.busy) return;
        const at = state.step;
        state.step = (at + 1) % 5;
        if (at === 0) {
          grind(0, 1.5, 82);
          light(0, 1.45);
          sounds.tone(196, { at: 1.5, to: 294, len: 1.1, level: 0.04, wave: 'triangle', attack: 0.2, vib: [6, 4] });
        } else if (at === 1) {
          grind(1, 1.3, 96);
          light(1, 1.25);
          sounds.tone(247, { at: 1.3, to: 370, len: 1, level: 0.04, wave: 'triangle', attack: 0.2, vib: [6, 4] });
          bolts.forEach((_, k) => { sounds.click(1.6 + k * 0.17, 0.08, 1500); sounds.thud(1.66 + k * 0.17, 0.08, 130 + k * 12); });
          play.go(0.95, (p) => { state.bolt = p; }, 1.6);
        } else if (at === 2) {
          grind(2, 1.5, 70);
          light(2, 1.4);
          play.go(2.6, (p) => { state.dust = p < 1 ? p : -1; }, 0.35);
          play.go(0.9, (p) => { state.white = ease(p); }, 1.6);
          sounds.air(2400, { at: 0.5, to: 900, len: 1.4, level: 0.02, attack: 0.2 });
          [0, 7, 12].forEach((n, k) => sounds.struck(330 * 2 ** (n / 12), { at: 1.65 + k * 0.12, len: 1.6, level: 0.035, of: 'glass' }));
        } else if (at === 3) {
          sounds.thud(0, 0.14, 60);
          sounds.air(260, { at: 0.15, to: 700, len: 1.4, level: 0.07, attack: 0.3 });
          sounds.tone(110, { at: 0.2, to: 220, len: 1.6, level: 0.05, wave: 'triangle', attack: 0.4 });
          [0, 4, 7, 12, 16].forEach((n, k) => sounds.struck(262 * 2 ** (n / 12), { at: 0.5 + k * 0.13, len: 2, level: 0.03, of: 'glass' }));
          jolt.push(0.12);
          play.go(1.7, (p) => { state.open = p < 0.14 ? 0.03 * ease(p / 0.14) : mix(0.03, 1, back(clamp((p - 0.14) / 0.86))); });
          play.go(1.3, (p) => { state.out = ease(p); }, 1.1);
          sounds.ratchet(12, 0.09, { at: 1.15, level: 0.016, f: 2100 });
          sounds.click(2.4, 0.05, 1800);
          play.at(2.6, () => ctx.say?.('Most feared thing there is. Take a seat'));
        } else {
          // Shut: the chair whisked in, the doors slammed, then every lock home on the beat.
          sounds.air(1200, { to: 300, len: 0.25, level: 0.08 });
          play.go(0.22, (p) => { state.out = 1 - ease(p); });
          play.go(0.26, (p) => { state.open = 1 - p * p; }, 0.14);
          sounds.thud(0.4, 0.2, 62);
          sounds.struck(120, { at: 0.4, len: 0.8, level: 0.06, of: 'tin' });
          play.at(0.4, () => { jolt.push(0.5); state.white = 0; });
          [2, 1, 0].forEach((k, n) => {
            const when = 0.5 + n * 0.21;
            play.go(0.19, (p) => { state.turn[k] = 1 - p ** 3; state.light[k] = 1 - p; }, when);
            sounds.thud(when + 0.18, 0.18, 74 + n * 14);
            sounds.click(when + 0.18, 0.07, 1300);
            play.at(when + 0.19, () => jolt.push(n % 2 ? -0.24 : 0.24));
          });
          play.go(0.2, (p) => { state.bolt = 1 - bounce(p); }, 1.16);
          sounds.thud(1.24, 0.2, 55);
          play.at(1.26, () => jolt.push(0.4));
          // And hums, pleased with itself.
          [[0, 1.7, 0.5], [4, 2.2, 0.35], [2, 2.55, 1]].forEach(([n, w, len]) => { for (const [m, l] of [[1, 0.05], [2, 0.018]]) sounds.tone(98 * m * 2 ** (n / 12), { at: w, len, level: l, wave: 'triangle', attack: 0.08, vib: [5, 2] }); });
          play.go(1.9, (p) => { state.smug = p; }, 1.65);
          play.at(1.7, () => ctx.say?.('It never happened'));
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const shake = jolt.tick(dt);
        box.rotation.z = shake * 0.35;
        box.position.y = H + Math.abs(shake) * 0.12;
        cube.rotation.y = state.smug > 0 && state.smug < 1 ? Math.sin(state.smug * TAU * 3) * 0.03 * bump(state.smug) : 0;
        doors.forEach(({ leaf, halves, side }) => {
          leaf.rotation.y = side * state.open * 2.05;
          halves.forEach((h, k) => {
            h.rotation.z = OUT_OF_LINE[k] * (1 - state.turn[k]);
            h.position.z = -0.006 + k * 0.0012 + state.open * k * 0.006;
          });
        });
        bolts.forEach((b, k) => {
          const p = back(clamp(state.bolt * 2.2 - k * 0.4));
          b.position.z = H - 0.0004 + p * 0.0135;
          b.rotation.z = 0.785 + p * Math.PI * 0.75;
        });
        stage.position.z = -0.012 + state.out * 0.062;
        // The carving's light: a slow breath at rest, brighter as one bends to it, two knocks if somebody waits.
        const near = clamp(1.3 - Math.hypot(ctx.eye.x, ctx.eye.y - H, ctx.eye.z));
        const beat = (t % 4) / 4;
        const knock = ctx.waiting && state.step === 0 ? bump(clamp(beat * 14)) + bump(clamp(beat * 14 - 1.6)) : 0;
        const rest = 0.1 + 0.14 * near * (0.7 + 0.3 * Math.sin(t * 1.3)) + 0.7 * knock + (ctx.cloister ? 0.4 + 0.4 * Math.sin(t * 3) : 0) + 0.8 * bump(state.smug);
        tint.now.copy(tint.green).lerp(tint.white, state.white);
        locks.forEach((m, k) => m.emissive.copy(tint.now).multiplyScalar(rest + state.light[k] * (1.25 + 0.12 * Math.sin(t * 2.1 + k))));
        const all = (state.light[0] + state.light[1] + state.light[2]) / 3;
        sides.emissive.copy(tint.now).multiplyScalar(rest * 0.8 + all * 0.8);
        room.color.copy(tint.now).multiplyScalar(0.05 + 0.5 * all + 0.55 * state.white);
        pool.material.opacity = clamp(state.open) * 0.95;
        blaze.material.opacity = 0.16 * all * (1 - clamp(state.open)) + 0.5 * bump(clamp(state.open)) + 0.12 * clamp(state.open);
        // The shape in the mirror goes as the eye goes, and grows as it comes near.
        const far = Math.max(0.15, ctx.eye.z);
        lean[0].to = clamp(ctx.eye.x / far, -1, 1) * 0.3;
        lean[1].to = clamp((ctx.eye.y - 0.2) / far, -0.5, 1) * 0.12;
        const size = clamp(0.75 + 0.35 * far, 0.8, 1.35);
        glassFace.repeat.set(size, size);
        glassFace.offset.set((1 - size) / 2 - lean[0].tick(dt), (1 - size) / 2 - lean[1].tick(dt));
        // Dust out of the joints, down the front.
        for (let k = 0; k < 90; k += 1) {
          const p = state.dust < 0 ? -1 : state.dust * 2.6 - hash(k * 3) * 1.5;
          const a = hash(k * 7) * TAU;
          const fall = 0.5 * 0.32 * p * p;
          const y0 = H + Math.sin(a) * 0.075;
          const y = Math.max(0.002, y0 - fall);
          dust.set(k, Math.cos(a) * 0.075 + 0.006 * Math.sin(p * 5 + k), y, H + 0.004 + 0.02 * p * hash(k * 5), 0.005 + 0.012 * hash(k * 11), p < 0 ? 0 : 0.85 * clamp(p * 8) * (1 - clamp((p - 0.8) / 0.3)));
        }
        dust.done();
      },
    };
  },
};
