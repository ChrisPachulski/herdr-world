// A china mug with a piece out of its rim, on the dispensary's counter, to be washed up, and beside it a corked tube of gold dust that
// is not dust. Let out, the dust mends the mug. Let out again it cannot find anything wrong, so it improves it:
// a second handle, then a face with a gas mask, which looks at you. It will want its mother. The third time it has
// understood, and puts the tea in.
import { THREE, TAU, hash, clamp, lerp, enamel, brass, glass, group, words, rope, turned, weld, canvasTex, FACE } from './bits.js';

const R = 0.0385, H = 0.088;
const BITE = { a: 0.55, wide: 0.62, deep: 0.022 };    // the piece out of the rim: where, how far round, how far down

// A moulded face tapering from the brow to the socket of the respirator.
function gasMask(f, mask) {
  const rubber = f.finish({ ink: '#5E6069', rough: 0.76, worn: 0.48, dirt: '#39373A' });
  const ivory = f.finish({ ink: '#EDEBE9', rough: 0.42, worn: 0.3, dirt: '#7B746C' });
  const eyes = f.finish({ ink: '#191B16', rough: 0.36, coat: 0.16, worn: 0.27, glow: '#FFD070', bright: 0 });
  const cheeks = turned([
    [0, -0.033], [0.014, -0.03], [0.018, -0.018], [0.027, -0.006],
    [0.034, 0.01], [0.032, 0.025], [0.026, 0.033], [0.014, 0.037], [0, 0.038],
  ], { sides: 48 }).scale(1, 1, 0.56);
  const grey = [[cheeks, [0, 0, -0.003]]], white = [], lenses = [], dark = [];
  for (const s of [-1, 1]) {
    grey.push([rope([[s * 0.026, 0.013, 0], [s * 0.034, 0.016, -0.012], [s * 0.039, 0.018, -0.032]], 0.003, { segs: 12, sides: 8, flat: 0.4 })]);
    // The rubber sockets splay apart. Each pane sits just behind two rolled, pale lips.
    const at = [s * 0.0156, 0.009, 0.0145], turn = [Math.PI / 2 - 0.08, 0, -s * 0.37];
    grey.push([turned([[0.015, -0.01], [0.015, 0], [0.014, 0.001], [0, 0.001]], { sides: 40 }), at, turn]);
    // The tiny dark fasteners sit on the rubber just outside the white rim.
    const rivets = [];
    for (let i = 0; i < 20; i += 1) {
      const a = TAU * i / 20;
      rivets.push([new THREE.SphereGeometry(0.00059, 6, 4), [0.0146 * Math.sin(a), 0.0005, 0.0146 * Math.cos(a)]]);
    }
    dark.push([weld(rivets), at, turn]);
    white.push([turned([
      [0.014, 0], [0.014, 0.0025], [0.0135, 0.0034], [0.0129, 0.0035],
      [0.0124, 0.0029], [0.0118, 0.0034], [0.0112, 0.0033], [0.0106, 0.0028], [0.0105, 0.001],
    ], { sides: 40 }), at, turn]);
    lenses.push([turned([[0.011, 0.0015], [0.009, 0.0021], [0, 0.0026]], { sides: 40 }), at, turn]);
  }
  // A white binding around the filter canister and a recessed dark backing behind the holes.
  const at = [0, -0.021, 0.012], turn = [Math.PI / 2 + 0.91, 0, 0];
  grey.push([turned([[0.015, -0.012], [0.0165, 0.004], [0.0165, 0.007], [0.015, 0.009]], { sides: 40 }), at, turn]);
  white.push([turned([[0.0157, 0.007], [0.0166, 0.008], [0.0163, 0.009], [0.0161, 0.013], [0.0164, 0.014], [0.0161, 0.015], [0.0154, 0.0155], [0.014, 0.0155]], { sides: 40 }), at, turn]);
  const holes = canvasTex(256, 256, (pen, w) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, w);
    pen.globalCompositeOperation = 'destination-out';
    for (const [r, count] of [[0, 1], [32, 6], [64, 12], [96, 18]]) {
      for (let i = 0; i < count; i += 1) {
        const a = TAU * i / count;
        pen.beginPath();
        pen.arc(w / 2 + r * Math.cos(a), w / 2 + r * Math.sin(a), 9, 0, TAU);
        pen.fill();
      }
    }
  });
  dark.push([turned([[0.015, 0.0163], [0, 0.0163]], { sides: 40 }), at, turn]);
  f.put(weld(dark), f.finish({ ink: '#19211D', rough: 0.72 }), [0, 0, 0], [0, 0, 0], mask);
  f.put(turned([[0.015, 0.015], [0.015, 0.0165], [0.0145, 0.017, 1], [0, 0.017]], { sides: 40 }),
    f.finish({ ink: '#689372', rough: 0.58, soft: 0.85, worn: 0.32, map: holes, cut: true }), at, turn, mask);
  for (const [parts, material] of [[grey, rubber], [white, ivory], [lenses, eyes]]) {
    f.put(weld(parts), material, [0, 0, 0], [0, 0, 0], mask);
  }
  return eyes;
}

// Lift the face into view as it grows, then tip back towards the rim for tea.
const pose = (amount) => ({
  size: lerp(0.165, 0.138, amount),
  face: [lerp(0.42, 0.06, amount), 0.24 * amount, 0],
  at: [lerp(0.018, -0.018, amount), 0.045, 0.026 * amount],
});

export default {
  id: 'sick-mug',
  name: 'A mug that was mended too well',
  room: 'sickbay',
  place: { at: [-7.62, 1.25, 5.7], turn: 1.3 },
  line: (f) => f.state.says ?? 'A chipped mug, and a tube of something gold',
  hold: pose(0),
  parts: { cork: (f) => (f.state.out ? 'They are busy' : 'The cork. They only want to help'), mug: (f) => (['Best china. Not at its best', 'As new', 'Two handles. Well, it is a view', 'It is asking for somebody', 'Tea. There is no trouble it cannot help'][f.state.n]) },
  sound: {
    pop: (s) => { s.tone({ pitch: 420, to: 1150, for: 0.07, loud: 0.7 }); s.noise({ band: 1800, q: 1, for: 0.05, loud: 0.4 }); },
    swarm: (s) => { for (let k = 0; k < 26; k += 1) s.tone({ pitch: [1047, 1319, 1568, 2093, 2637][Math.floor(hash(k * 3.3) * 5)] * (1 + 0.01 * hash(k)), at: 0.1 + k * 0.09, for: 0.5, loud: 0.06 + 0.05 * hash(k * 7), pan: hash(k * 5) * 2 - 1 }); s.noise({ band: 4200, q: 3, for: 2.6, loud: 0.07, rise: 0.8 }); },
    set: (s) => { s.ring(2093, { for: 1.1, loud: 0.3 }); s.tick({ loud: 0.3, pitch: 3200 }); },
    mummy: (s) => { s.noise({ band: 900, to: 500, q: 3, for: 0.8, loud: 0.4, rise: 0.3 }); s.tone({ wave: 'sawtooth', pitch: 294, to: 330, band: 760, q: 5, at: 0.9, for: 0.28, loud: 0.4, rise: 0.05 }); s.tone({ wave: 'sawtooth', pitch: 330, to: 262, band: 640, q: 5, at: 1.2, for: 0.42, loud: 0.4, rise: 0.05 }); s.noise({ band: 1100, to: 1500, q: 3, for: 0.7, loud: 0.3, rise: 0.4, at: 1.8 }); },
    pour: (s) => { s.noise({ band: 900, to: 1800, q: 5, for: 1.3, loud: 0.35, rise: 0.15 }); for (let k = 0; k < 14; k += 1) s.tone({ pitch: 500 + 40 * k + 200 * hash(k), to: 900 + 40 * k, at: 0.1 + k * 0.08, for: 0.06, loud: 0.12 }); s.ring(1568, { at: 1.35, for: 1, loud: 0.14 }); },
  },
  make(f) {
    const face = (mask) => canvasTex(1024, 512, (pen, w, h) => {
      pen.fillStyle = '#F3EEE0';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#1C3A78';
      pen.lineWidth = 9;
      for (const y of [22, h - 26]) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(w, y); pen.stroke(); }
      pen.lineWidth = 3;
      for (const y of [38, h - 42]) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(w, y); pen.stroke(); }
      if (!mask) {
        words(pen, 'ALBION HOSPITAL', w * 0.5, h * 0.36, 33, { font: FACE, style: '700', color: '#1C3A78', spread: 0.08 });
        words(pen, 'WARD 802', w * 0.5, h * 0.5, 27, { font: FACE, style: '600', color: '#1C3A78', spread: 0.2 });
        pen.strokeStyle = '#1C3A78';
        pen.lineWidth = 5;
        pen.beginPath();
        pen.arc(w * 0.5, h * 0.7, 40, 0, TAU);
        pen.stroke();
        pen.fillStyle = '#1C3A78';
        pen.fillRect(w * 0.5 - 7, h * 0.7 - 26, 14, 52);
        pen.fillRect(w * 0.5 - 26, h * 0.7 - 7, 52, 14);
        pen.strokeStyle = 'rgba(90,70,40,0.35)';
        pen.lineWidth = 1;
        for (let k = 0; k < 14; k += 1) { let [x, y] = [hash(k * 3) * w, hash(k * 7) * h]; pen.beginPath(); pen.moveTo(x, y); for (let q = 0; q < 9; q += 1) { x += 22 * (hash(k * 9 + q) - 0.4); y += 22 * (hash(k * 11 + q) - 0.4); pen.lineTo(x, y); } pen.stroke(); }
      }
    });
    const china = enamel(f, '#FFFFFF', { map: face(false), rough: 0.18, coat: 1, worn: 0.22, dirt: '#8A6A3A', side: THREE.DoubleSide });
    const raw = f.finish({ ink: '#D8CDB4', rough: 0.95, worn: 0.3, side: THREE.DoubleSide });
    const mug = group(f, [-0.018, 0, 0]);
    // The rim's height at an angle, with the piece out of it, and the piece itself with the same broken edge.
    const broken = (a) => { const k = Math.atan2(Math.sin(a - BITE.a), Math.cos(a - BITE.a)) / (BITE.wide / 2); return Math.abs(k) >= 1 ? 0 : BITE.deep * (1 - Math.abs(k) ** 1.6) * (0.86 + 0.14 * Math.sin(a * 37) + 0.09 * Math.sin(a * 83)); };
    const wall = (from, to, r0, r1, n) => {
      const position = [], uv = [], index = [], sides = 120;
      for (let i = 0; i <= n; i += 1) for (let j = 0; j <= sides; j += 1) {
        const a = -Math.PI + (j / sides) * TAU, y = lerp(from(a), to(a), i / n), r = lerp(r0, r1, clamp(y / H)) ;
        position.push(Math.sin(a) * r, y, Math.cos(a) * r);
        uv.push(j / sides, y / H);
      }
      for (let i = 0; i < n; i += 1) for (let j = 0; j < sides; j += 1) { const a = i * (sides + 1) + j, b = a + sides + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    };
    const top = (a) => H - broken(a);
    const T = 0.0027;
    f.put(wall(() => 0.004, top, R * 0.95, R, 3), china, [0, 0, 0], [0, 0, 0], mug);
    f.put(wall(() => 0.006, top, R * 0.95 - T, R - T, 2), enamel(f, '#EFE8D6', { rough: 0.25, coat: 0.8, worn: 0.5, dirt: '#6A4218', side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], mug);
    f.put(weld([[turned([[0, 0.0062], [R * 0.95 - T, 0.0062]], { sides: 48 })], [turned([[0, 0.0018], [R * 0.72, 0.0018], [R * 0.76, 0], [R * 0.82, 0], [R * 0.86, 0.0016], [R * 0.95, 0.0042]], { sides: 64 })]]), enamel(f, '#F3EEE0', { side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], mug);
    // The rim: glazed where it is whole, raw where it is broken. The piece has the same, and closes on it.
    const rim = (in_, raw_) => { const position = [], index = [], uv = []; let n = 0; for (let j = 0; j <= 240; j += 1) { const a = -Math.PI + (j / 240) * TAU, b = broken(a); const on = in_(b); for (const [r, up] of [[R, 0], [R - T / 2, b > 0 ? 0 : 0.0011], [R - T, 0]]) { position.push(Math.sin(a) * r, H - (raw_ ? b : 0) + up, Math.cos(a) * r); uv.push(0.5, 0.99); } if (j && on && in_(broken(-Math.PI + ((j - 1) / 240) * TAU))) for (const q of [0, 1]) index.push(n - 3 + q, n - 2 + q, n + q, n - 2 + q, n + 1 + q, n + q); n += 3; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g; };
    const gilt = enamel(f, '#C9A24A', { side: THREE.DoubleSide, metal: 0.7, rough: 0.3 });
    f.put(rim((b) => b === 0, false), gilt, [0, 0, 0], [0, 0, 0], mug);
    f.put(rim((b) => b > 0, true), raw, [0, 0, 0], [0, 0, 0], mug);
    const chip = group(f, [0, 0, 0], [0, 0, 0], mug);
    const bit = (r) => { const position = [], uv = [], index = []; const n = 30; for (let j = 0; j <= n; j += 1) { const a = BITE.a + (j / n - 0.5) * BITE.wide * 0.995; for (const y of [H - broken(a), H]) { position.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push((a + Math.PI) / TAU, y / H); } if (j) index.push(j * 2 - 2, j * 2, j * 2 - 1, j * 2, j * 2 + 1, j * 2 - 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g; };
    f.put(bit(R), china, [0, 0, 0], [0, 0, 0], chip);
    f.put(bit(R - T), enamel(f, '#EFE8D6', { side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], chip);
    f.put(rim((b) => b > 0, false), gilt, [0, 0, 0], [0, 0, 0], chip);
    for (const part of chip.children) part.position.set(-Math.sin(BITE.a) * R, -(H - 0.009), -Math.cos(BITE.a) * R);   // it turns about its own middle
    const whole = new THREE.Vector3(Math.sin(BITE.a) * R, H - 0.009, Math.cos(BITE.a) * R);
    const lies = { at: new THREE.Vector3(0.043, 0.0032, 0.052), turn: new THREE.Euler(-1.32, 0.3, 0.5) };
    chip.position.copy(lies.at);
    chip.rotation.copy(lies.turn);
    const handle = (s) => rope([[s * (R - 0.001), 0.071, 0], [s * (R + 0.013), 0.074, 0], [s * (R + 0.0255), 0.063, 0], [s * (R + 0.0265), 0.046, 0], [s * (R + 0.0165), 0.03, 0], [s * (R * 0.97 - 0.001), 0.021, 0]], (u) => 0.0045 + 0.0014 * Math.abs(u - 0.5) * 2, { segs: 34, sides: 16, flat: 1.35 });
    f.put(handle(-1), enamel(f, '#F3EEE0'), [0, 0, 0], [0, 0, 0], mug);
    const other = f.put(handle(1), enamel(f, '#F3EEE0'), [0, 0, 0], [0, 0, 0], mug);
    other.visible = false;
    f.part('mug', mug);
    // The face: rubber, two glass eyes and the drum of the filter, coming up out of the china.
    const mask = group(f, [0, 0.047, R - 0.0035], [0, 0, 0], mug);
    const eyes = gasMask(f, mask);
    mask.visible = false;
    // The tea that comes in the end, and its steam.
    const tea = f.put(turned([[0, 0], [R - T - 0.0002, 0], [R - T, 0.0004]], { sides: 48 }), f.finish({ ink: '#9A4E1C', rough: 0.06, coat: 1, worn: 0, soft: 0.6 }), [0, 0.02, 0], [0, 0, 0], mug);
    tea.visible = false;
    const steam = [0, 1, 2].map((k) => { const h = f.halo('#FFE8CC', 0.035); h.position.set(-0.018, 0.1, 0); f.body.add(h); return h; });

    // The tube: brass foot and collar, a cork, the gold in it.
    const tube = group(f, [0.0455, 0, -0.012]);
    f.put(weld([[turned([[0, 0], [0.0128, 0], [0.0132, 0.0014], [0.0115, 0.003], [0.0105, 0.0062], [0, 0.0062]], { sides: 40 })], [turned([[0.0102, 0.0555], [0.0112, 0.056], [0.0112, 0.0605], [0.0102, 0.061]], { sides: 40 })]]), Object.assign(brass(f), { side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], tube);
    const inside = f.finish({ ink: '#FFC23C', rough: 0.4, worn: 0, glow: '#FFA51E', bright: 0.85, glowMap: canvasTex(128, 256, (pen, w, h) => { pen.fillStyle = '#4A4A4A'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 700; k += 1) { pen.fillStyle = `rgba(255,255,255,${hash(k) * 0.9})`; pen.fillRect(hash(k * 3) * w, hash(k * 5) * h, 2.2, 2.2); } }) });
    const dust = f.put(new THREE.CylinderGeometry(0.0088, 0.0088, 0.036, 32).translate(0, 0.018, 0), inside, [0, 0.0066, 0], [0, 0, 0], tube);
    f.put(new THREE.CylinderGeometry(0.0101, 0.0101, 0.053, 40, 1, true), glass(f, '#FFF0D0'), [0, 0.0325, 0], [0, 0, 0], tube);
    const cork = group(f, [0, 0.0592, 0], [0, 0, 0], tube);
    f.put(turned([[0, 0], [0.0088, 0], [0.0098, 0.0115], [0.0092, 0.0128], [0, 0.0128]], { sides: 36 }), f.finish({ ink: '#B98A58', rough: 0.95, worn: 0.9, dirt: '#5A3418' }), [0, 0, 0], [0, 0, 0], cork);
    f.part('cork', tube);
    const shine = f.halo('#FFB42E', 0.07);
    shine.position.set(0.0455, 0.026, -0.006);
    f.body.add(shine);
    const swarm = f.motes({ count: 260, color: '#FFC24A', size: 0.0032, spread: 0.03 });
    f.body.add(swarm);
    f.own = { chip, lies, whole, other, mask, eyes, tea, steam, cork, dust, inside, shine, swarm, home: [0.0455, 0.03, -0.012] };
    f.state.n = 0;
    // Where they gather for each thing they do.
    const aim = { 1: Array.from({ length: 40 }, (_, k) => { const a = BITE.a + (k / 39 - 0.5) * BITE.wide; return [-0.018 + Math.sin(a) * R, H - broken(a), Math.cos(a) * R]; }), 2: Array.from({ length: 40 }, (_, k) => { const a = -1.5 + (k / 39) * 3; return [-0.018 + R + 0.004 + Math.cos(a) * 0.022, 0.047 + Math.sin(a) * 0.026, 0]; }), 3: Array.from({ length: 60 }, (_, k) => { const a = k * 0.7; return [-0.018 + Math.cos(a) * 0.024 * hash(k), 0.047 + Math.sin(a) * 0.027 * hash(k), R + 0.004]; }), 4: Array.from({ length: 50 }, (_, k) => { const a = k * 1.1; return [-0.018 + Math.cos(a) * 0.03 * hash(k * 3), H * 0.9, Math.sin(a) * 0.03 * hash(k * 3)]; }) };
    f.own.aim = aim;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.out) return;
    if (part === 'mug' && state.n === 3) { f.say('mummy'); f.run('stare', 1.8, (p) => { o.eyes.uniforms.uGlow.value.set('#FFD070').multiplyScalar(Math.sin(p * Math.PI)); }); state.says = 'It wants to know if you are its mummy'; return; }
    state.out = true;
    const n = state.n === 4 ? 0 : state.n + 1;
    f.say('pop');
    f.spring('cork', 1, (v) => { o.cork.position.set(0.022 * v, 0.0592 + 0.03 * v - 0.075 * v * v, 0.02 * v); o.cork.rotation.set(1.5 * v, 0, -0.3 * v); }, { from: 0, stiff: 120, damp: 12 });
    if (!n) {
      // All undone again, by itself, at a tap: the piece falls out and the tea is drunk.
      state.says = 'They have put it back as it was. Tidy';
    }
    f.after(0.25, () => {
      f.say('swarm');
      o.swarm.position.set(0, 0, 0);
      if (n) o.swarm.shape(o.aim[n]);
      f.run('swarm', 1.5, (p) => { o.swarm.set({ bright: Math.min(1, p * 3) * 1.3, gather: p, rise: 0.09, spread: 0.05 }); o.dust.scale.y = 1 - 0.93 * p; o.shine.set(0.55 * (1 - p)); });
    });
    f.after(1.9, () => {
      const { chip, lies } = o;
      if (n === 1) {
        const from = chip.quaternion.clone(), to = new THREE.Quaternion();
        f.run('mend', 0.95, (p) => { chip.position.lerpVectors(lies.at, o.whole, p); chip.position.y += Math.sin(p * Math.PI) * 0.045; chip.quaternion.slerpQuaternions(from, to, p); }, { then: () => f.say('set') });
        state.says = 'Mended. You would never know';
      } else if (n === 2) {
        o.other.visible = true;
        f.run('mend', 0.9, (p) => { o.other.scale.set(0.45 + 0.55 * p, p, p); o.other.position.y = 0.047 * (1 - p); }, { then: () => f.say('set') });
        state.says = 'Nothing was wrong with it, so they improved it';
      } else if (n === 3) {
        o.mask.visible = true;
        f.run('mend', 1.1, (p) => { o.mask.scale.set(p, p, 0.05 + 0.95 * p); f.hold = pose(p); }, { then: () => { f.say('mummy'); f.run('stare', 1.8, (p) => { o.eyes.uniforms.uGlow.value.set('#FFD070').multiplyScalar(Math.sin(p * Math.PI)); }); } });
        state.says = 'Oh dear. That is what they think a mug looks like';
      } else if (n === 4) {
        f.run('off', 0.7, (p) => { o.mask.scale.setScalar(Math.max(0.001, 1 - p)); f.hold = pose(1 - p); }, { then: () => { o.mask.visible = false; } });
        f.after(0.5, () => { f.say('pour'); o.tea.visible = true; f.run('tea', 1.4, (p) => { o.tea.position.y = lerp(0.012, H - 0.011, p); o.tea.scale.setScalar(lerp(0.95, 0.99, p)); }); });
        state.says = 'Somebody has told them. Just this once, everybody has tea';
      } else {
        o.other.visible = o.tea.visible = false;
        const from = new THREE.Quaternion(), to = new THREE.Quaternion().setFromEuler(lies.turn);
        f.run('mend', 0.8, (p) => { chip.position.lerpVectors(o.whole, lies.at, p); chip.position.y += Math.sin(p * Math.PI) * 0.03; chip.quaternion.slerpQuaternions(from, to, p); }, { then: () => f.say('set') });
      }
      state.n = n;
    });
    f.after(3.3, () => {
      f.run('swarm', 1.1, (p) => { o.swarm.set({ bright: 1.3 * (1 - p), gather: 1 - p, rise: 0.05, spread: 0.02 }); o.swarm.position.set(...o.home).multiplyScalar(p); o.dust.scale.y = 0.07 + 0.93 * p; o.shine.set(0.55 * p); }, { then: () => { o.swarm.set({ bright: 0 }); f.spring('cork', 0, (v) => { o.cork.position.set(0.022 * v, 0.0592 + 0.03 * v - 0.075 * v * v, 0.02 * v); o.cork.rotation.set(1.5 * v, 0, -0.3 * v); }, { damp: 20 }); state.out = false; } });
    });
  },
  every(f) {
    const { own: o, state } = f;
    if (!state.out) { o.inside.uniforms.uGlow.value.set('#FFA51E').multiplyScalar(0.8 + 0.25 * Math.sin(f.t * 2.3)); o.shine.set(0.5 + 0.12 * Math.sin(f.t * 2.3)); }
    o.steam.forEach((h, k) => { const u = (f.t * 0.24 + k / 3) % 1; h.position.set(-0.018 + Math.sin(f.t * 0.9 + k * 2 + u * 3) * 0.008, H + u * 0.055, 0); h.set(state.n === 4 && !state.out ? 0.075 * Math.sin(u * Math.PI) : 0, 0.02 + 0.045 * u); });
  },
  sketch(pen, x, y, s, h) {
    h.loop(x - s * 0.08, y - s * 0.2, s * 0.2, s * 0.05);
    h.curve([[x - s * 0.28, y - s * 0.2], [x - s * 0.26, y + s * 0.27], [x + s * 0.1, y + s * 0.27], [x + s * 0.12, y - s * 0.2]]);
    h.loop(x - s * 0.32, y + s * 0.02, s * 0.08, s * 0.13);
    h.curve([[x - s * 0.05, y - s * 0.15], [x, y - s * 0.05], [x + s * 0.05, y - s * 0.16]]);
    h.box(x + s * 0.24, y - s * 0.02, s * 0.12, s * 0.28);
    h.box(x + s * 0.26, y - s * 0.08, s * 0.08, s * 0.06);
    for (let k = 0; k < 7; k += 1) h.dot(x + s * (0.12 + 0.05 * k), y - s * (0.2 + 0.08 * Math.sin(k)), s * 0.01);
  },
};
