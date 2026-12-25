// One very small boot on a cobbler's last, half made, with its hammer lying by it. Pick the hammer and it does the rest itself:
// nails go in in time, the sole is drawn on, the lace finds its own way up the hooks, and the boot gets down and walks. It
// goes four steps, minds the edge, and comes back to be finished another day. Whoever these are for has not been in.
import { THREE, TAU, hash, clamp, lerp, smooth, iron, steel, brass, wood, group, rope, turned, slab, join, heightTex, canvasTex } from './bits.js';
import { sheet } from '../kit.js';

const TAPS = 9;

export default {
  id: 'boot-elf',
  name: 'A boot that is nearly finished',
  room: 'kitchen',
  place: { at: [-7.4, 1.05, 4.5], turn: 1.3 },
  line: (f) => f.state.says ?? 'A very small boot, half made. The hammer is still warm',
  hold: { face: [0.42, -0.45, 0], size: 0.19, at: [0.006, 0.05, 0] },
  parts: { hammer: (f) => (f.state.done > 0 ? 'It has done its work' : 'The hammer. Just start it'), boot: (f) => (['Not yet. It has no sole', 'It would like its lace', 'Go on, then. Off you go', 'Size: three. Inches'][f.state.done]) },
  sound: {
    tap: (s, k) => { s.tick({ loud: 0.6, pitch: 1500 + (k % 3) * 160 }); s.ring(1960 + (k % 3) * 220, { for: 0.22, loud: 0.12 }); s.thud({ loud: 0.3, pitch: 240 }); },
    lace: (s) => { for (let k = 0; k < 9; k += 1) s.noise({ band: 1900 + 170 * k, to: 3000 + 170 * k, q: 3, at: k * 0.16, for: 0.12, loud: 0.17, rise: 0.05 }); [523, 659, 784].forEach((p, k) => s.ring(p, { at: 1.5 + k * 0.09, for: 0.9, loud: 0.15 })); },
    step: (s, k) => { s.thud({ loud: 0.42, pitch: 170 + (k % 2) * 40 }); s.tone({ wave: 'sawtooth', pitch: 480, to: 560, band: 1200, q: 9, for: 0.09, at: 0.02, loud: 0.08 }); },
    hup: (s) => { s.tone({ pitch: 262, to: 523, for: 0.16, loud: 0.24 }); s.thud({ at: 0.36, loud: 0.5, pitch: 140 }); },
  },
  make(f) {
    // The last: an iron foot sole upward on its post, on a block of elm.
    f.put(slab(0.086, 0.064, 0.015, { round: 0.006, edge: 0.0026 }), wood(f, 'oak', { worn: 0.8 }), [-0.012, 0.0075, 0], [-Math.PI / 2, 0, 0]);
    const cast = iron(f, { worn: 0.75, rough: 0.42, ink: '#5A5A5E' });
    // One boot's shape, shared by the last and the leather: a sole's outline, and what rises from it.
    const L = 0.046;
    const half = (v) => 0.0088 * (v < 0.36 ? 0.72 + 0.1 * Math.sin((v / 0.36) * Math.PI) : 0.72 + 0.34 * Math.sin(clamp((v - 0.36) / 0.64) ** 0.86 * Math.PI)) * Math.sqrt(clamp(1 - (Math.max(0, v - 0.84) / 0.165) ** 2)) * Math.sqrt(clamp(1 - (Math.max(0, 0.12 - v) / 0.135) ** 2));
    const spine = (v) => 0.0018 * Math.sin((v - 0.3) * 3.2) * (v > 0.3 ? 1 : 0);
    const outline = Array.from({ length: 64 }, (_, k) => { const s = k < 32 ? 1 : -1, v = clamp((k < 32 ? k / 31 : (63 - k) / 31)); return new THREE.Vector2(spine(v) + s * half(v), (v - 0.5) * L); });
    const soleOf = (grow, depth, bevel = 0.0003) => new THREE.ExtrudeGeometry(new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x * grow, -p.y * grow))), { depth: depth - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, bevel, 0);
    f.put(join([[turned([[0.0125, 0], [0.0132, 0.0012], [0.0082, 0.0036], [0.0054, 0.0082], [0.0048, 0.0292], [0.0066, 0.0342], [0.0074, 0.036]], { sides: 40 }), [-0.012, 0.0148, 0]], [soleOf(0.94, 0.0044, 0.0014), [-0.012, 0.0498, 0], [0, 0, Math.PI]]]), cast);

    // The boot, built standing on its sole with the toe toward +z; the group turns it over onto the last.
    const boot = group(f, [-0.012, 0.0, 0]);
    const inner = group(f, [0, 0, 0], [0, 0, 0], boot);
    const grain = heightTex(256, 256, (pen, w) => { for (let k = 0; k < 900; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(200,200,200,0.3)' : 'rgba(50,50,50,0.35)'; pen.lineWidth = 1 + hash(k); pen.beginPath(); const [x, y] = [hash(k * 3) * w, hash(k * 5) * w]; pen.moveTo(x, y); pen.lineTo(x + 9 * (hash(k * 7) - 0.5), y + 9 * (hash(k * 9) - 0.5)); pen.stroke(); } pen.strokeStyle = 'rgba(30,30,30,0.8)'; pen.lineWidth = 3; for (let k = 0; k < 4; k += 1) { pen.beginPath(); pen.moveTo(w * 0.36, w * (0.4 + k * 0.03)); pen.quadraticCurveTo(w * 0.5, w * (0.42 + k * 0.034), w * 0.64, w * (0.4 + k * 0.03)); pen.stroke(); } });
    const hide = f.finish({ ink: '#8E3A1E', rough: 0.34, coat: 0.55, worn: 0.5, dirt: '#2A0E06', height: grain, deep: 0.0004, side: THREE.DoubleSide });
    const H = 0.036, welt = 0.0024;
    // The upper: round it is u from the front, by the side, to the front again; up it is v; the shaft stands over the heel.
    const upper = (u, v) => {
      const a = (u - 0.5) * TAU;                      // 0 at the heel's back, half a turn at the toe
      const k = 0.5 - 0.5 * Math.cos(a);              // 0 heel, 1 toe
      const s = Math.sin(a);
      const along_ = lerp(0.03, 0.985, k);
      const low = [spine(along_) + Math.sign(s) * half(along_) * Math.min(1, Math.abs(s) * 3.4) * 1.0, (along_ - 0.5) * L];
      const top = [Math.sin(a) * 0.0082, (0.215 - 0.5) * L - Math.cos(a) * 0.0088];
      const up = smooth(clamp(v * 1.02));
      const vamp = k > 0.45 ? smooth((k - 0.45) / 0.55) : 0;
      const q = clamp(up ** (1 - 0.52 * vamp));
      const x = lerp(low[0], top[0], q), z = lerp(low[1], top[1], clamp(up ** (1 + 0.1 * vamp) * (1 + 0.12 * vamp * Math.sin(v * Math.PI))));
      const y = welt + v * H - vamp * (0.0052 * Math.sin(v * Math.PI) ** 0.7) * (v < 0.6 ? 1.4 : 0.6) + 0.0026 * vamp * Math.sin(Math.min(1, v * 3) * Math.PI / 2);
      const ankle = 1 - 0.13 * Math.exp(-(((v - 0.52) / 0.16) ** 2)) * (1 - vamp * 0.4);
      return [x * ankle, y + (v > 0.94 ? 0.0012 * (1 - k) : 0), z];
    };
    f.put(sheet(upper, 54, 30), hide, [0, 0, 0], [0, 0, 0], inner);
    f.put(sheet((u, v) => { const [x, y, z] = upper(u, lerp(0.55, 1, v)); const c = (0.215 - 0.5) * L; return [x * 0.93, y, c + (z - c) * 0.93]; }, 40, 8), f.finish({ ink: '#D8B07A', rough: 0.8, worn: 0.4, side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], inner);
    f.put(rope(Array.from({ length: 24 }, (_, k) => { const [x, y, z] = upper(k / 24, 1); return [x * 0.97, y, z]; }), 0.00075, { segs: 60, sides: 8, closed: true }), f.finish({ ink: '#6A2410', rough: 0.4, coat: 0.5, worn: 0.4 }), [0, 0, 0], [0, 0, 0], inner);
    // The tongue and its loop at the heel.
    f.put(join([[sheet((u, v) => [(u - 0.5) * 0.0084, lerp(0.0185, 0.0425, v), lerp(0.0062, -0.0018, v ** 0.8) - 0.0014 * (2 * u - 1) ** 2 + 0.0012 * v * v], 8, 14)], [rope([[-0.0022, 0.0325, -0.0222], [-0.002, 0.0405, -0.0236], [0.002, 0.0405, -0.0236], [0.0022, 0.0325, -0.0222]], 0.0006, { segs: 18, sides: 7, flat: 2 })]]), hide, [0, 0, 0], [0, 0, 0], inner);
    // Welt and stitches are there; the sole and heel come.
    f.put(soleOf(1.05, 0.0016), f.finish({ ink: '#B07A44', rough: 0.7, worn: 0.5 }), [0, 0.0012, 0], [0, 0, 0], inner);
    f.put(join(outline.filter((_, k) => k % 2 === 0).map((p) => [new THREE.CapsuleGeometry(0.00022, 0.0009, 3, 6), [p.x * 1.03, 0.0029, p.y * 1.02], [Math.PI / 2, 0, 0]])), f.finish({ ink: '#F0E2BC', rough: 0.8, worn: 0.2 }), [0, 0, 0], [0, 0, 0], inner);
    const sole = group(f, [0, 0, 0], [0, 0, 0], inner);
    f.put(join([[soleOf(1.05, 0.0022, 0.0004), [0, -0.0011, 0]]]), f.finish({ ink: '#6A4222', rough: 0.55, worn: 0.6 }), [0, 0, 0], [0, 0, 0], sole);
    f.put(join([[turned([[0, 0], [0.0072, 0], [0.0076, 0.0008], [0.007, 0.0052], [0, 0.0052]], { sides: 34 }), [0, -0.0062, -0.0162], [0, 0, 0], [0.94, 1, 1]]]), f.finish({ ink: '#3A2012', rough: 0.45, coat: 0.3, worn: 0.5 }), [0, 0, 0], [0, 0, 0], sole);
    const nails = Array.from({ length: TAPS }, (_, k) => { const p = outline[Math.floor(((k + 0.5) / TAPS) * 64)]; const n = f.put(turned([[0, 0.0005], [0.0007, 0.0003], [0.0008, 0], [0.0002, -0.0001], [0.0001, -0.0036], [0, -0.0038]], { sides: 12 }), brass(f), [p.x * 0.84, -0.0014, p.y * 0.9], [Math.PI, 0, 0], sole); n.visible = false; return n; });
    sole.visible = false;
    // Hooks, five a side, and the lace: drawn on point by point.
    const hookAt = (k, s) => { const v = lerp(0.34, 0.93, k / 4); const y = welt + v * H + 0.001; const z = lerp(0.0112, -0.0016, (k / 4) ** 0.8) + 0.0012; return [s * lerp(0.0052, 0.0046, k / 4), y, z]; };
    f.put(join([0, 1, 2, 3, 4].flatMap((k) => [-1, 1].map((s) => [new THREE.TorusGeometry(0.00085, 0.0003, 7, 14), hookAt(k, s), [-0.7, 0, 0]]))), brass(f), [0, 0, 0], [0, 0, 0], inner);
    const zig = [];
    for (let k = 0; k < 5; k += 1) for (const s of k % 2 ? [1, -1] : [-1, 1]) { const [x, y, z] = hookAt(k, s); zig.push([x, y + 0.0004, z + 0.0011]); }
    const [lx, ly, lz] = zig.at(-1);
    const lace = f.put(rope([...zig, [lx * 0.4, ly + 0.0012, lz + 0.0016], [0.0062, ly + 0.0032, lz + 0.0024], [0.0078, ly - 0.0012, lz + 0.0032], [0.0006, ly + 0.0004, lz + 0.0022], [-0.0062, ly + 0.0032, lz + 0.0024], [-0.0078, ly - 0.0012, lz + 0.0032], [0, ly + 0.0002, lz + 0.0024], [0.0032, ly - 0.0062, lz + 0.0052], [0.0042, ly - 0.0112, lz + 0.0072]], 0.00052, { segs: 190, sides: 7 }), f.finish({ ink: '#E8C46A', rough: 0.8, soft: 0.4, worn: 0.2 }), [0, 0, 0], [0, 0, 0], inner);
    lace.geometry.setDrawRange(0, 0);
    f.part('boot', boot, 0.002);

    // The hammer: a cobbler's, its face broad and round, its cheek thin, the handle ash and worn.
    const hammer = group(f, [0.05, 0.0072, 0.016], [0, 0.6, 0]);
    f.put(join([[rope([[-0.0125, 0, 0], [-0.006, 0.0004, 0], [0.002, 0.0006, 0], [0.011, -0.0004, 0], [0.0185, -0.0036, 0]], (u) => 0.0034 + 0.0006 * Math.sin(u * 6) - (u > 0.7 ? (u - 0.7) * 0.0082 : 0), { segs: 34, sides: 20 })], [turned([[0, 0.0024], [0.0052, 0.002], [0.0066, 0.0008], [0.0066, -0.0008], [0.0042, -0.003]], { sides: 36 }), [-0.0128, 0, 0], [0, 0, Math.PI / 2]]]), steel(f, { ink: '#A8ACB2', worn: 0.6 }), [0, 0, 0], [0, 0, 0], hammer);
    f.put(rope([[0, 0, -0.0042], [0, 0, 0.012], [0, 0.0002, 0.034], [0, 0, 0.0585]], (u) => 0.0022 + 0.0011 * smooth(clamp((u - 0.35) / 0.4)), { segs: 40, sides: 16 }), wood(f, 'beech', { worn: 0.7 }), [0, 0, 0], [0, 0, 0], hammer);
    f.part('hammer', hammer, 0.004);
    // A tin lid of tacks.
    f.put(join([[turned([[0, 0.0005], [0.0098, 0.0005], [0.0104, 0], [0.0106, 0.0036], [0.01, 0.0036], [0.0098, 0.0012], [0, 0.001]], { sides: 40 }), [0.0545, 0, -0.022]], ...Array.from({ length: 20 }, (_, k) => { const a = hash(k * 3) * TAU, r = 0.0078 * Math.sqrt(hash(k * 5)); return [new THREE.ConeGeometry(0.0007, 0.0036, 7), [0.0545 + Math.cos(a) * r, 0.0018 + 0.0012 * hash(k), -0.022 + Math.sin(a) * r], [Math.PI / 2 - 0.2, 0, hash(k * 7) * 6]]; })]), brass(f));
    // Upside down on the last, or on its feet: over is 1 and 0.
    const pose = (over, x = 0, z = 0, lift = 0, turn = 0, lean = 0) => { boot.position.set(-0.012 + x, lerp(0.0062, 0.0538, over) + lift, z); boot.rotation.set(lean, turn, 0); inner.rotation.z = Math.PI * over; };
    pose(1);
    f.own = { boot, inner, sole, nails, lace, hammer, pose, count: lace.geometry.index.count };
    f.state.done = 0;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (state.done === 0) {
      if (part === 'boot') { state.says = 'It has no sole yet. Start the hammer'; return; }
      state.busy = true;
      state.says = 'It does not need holding';
      o.sole.visible = true;
      f.run('sole', 0.45, (p) => { o.sole.position.y = -0.024 * (1 - p); });
      const rest = { p: new THREE.Vector3(0.05, 0.0072, 0.016), r: 0.6 };
      f.run('up', 0.5, (p) => { o.hammer.position.lerpVectors(rest.p, o.h ??= new THREE.Vector3(0.0005, 0.0755, 0.0), p); o.hammer.rotation.set(0, lerp(rest.r, 0, p), lerp(0, Math.PI / 2 - 0.5, p)); }, { then: () => {
        // Nine taps, quick quick slow, round the sole.
        const beats = [0, 0.22, 0.44, 0.88, 1.1, 1.32, 1.76, 1.98, 2.2];
        f.run('tap', 2.6, (p) => {
          const t = p * 2.6;
          let k = -1;
          beats.forEach((b, i) => { if (t >= b + 0.12) k = i; });
          const next = Math.min(TAPS - 1, k + 1), n = o.nails[next].position;
          const since = clamp((t - (beats[next] ?? 9)) / 0.12);
          const swing = t < beats[next] ? 0 : Math.sin(since * Math.PI * 0.5);
          const back = k >= 0 ? clamp((t - beats[k] - 0.12) / 0.1) : 1;
          const down = Math.max(swing, (1 - back) * (k >= 0 ? 1 : 0));
          o.hammer.position.x += (-0.012 - n.x + 0.0008 - o.hammer.position.x) * 0.35;
          o.hammer.position.z += (n.z - o.hammer.position.z) * 0.35;
          o.hammer.position.y = lerp(0.0785, 0.0695, down);
          o.hammer.rotation.z = lerp(Math.PI / 2 - 0.75, Math.PI / 2, down);
          for (let i = 0; i <= k; i += 1) if (!o.nails[i].visible) { o.nails[i].visible = true; f.say('tap', i); }
        }, { ease: (p) => p, then: () => {
          const at = o.hammer.position.clone(), rz = o.hammer.rotation.z;
          f.run('up', 0.6, (p) => { o.hammer.position.lerpVectors(at, rest.p, p); o.hammer.position.y += 0.012 * Math.sin(p * Math.PI); o.hammer.rotation.set(0, lerp(0, rest.r, p), rz * (1 - p)); }, { then: () => { state.done = 1; state.busy = false; state.says = 'Soled. It would like its lace'; } });
        } });
      } });
      return;
    }
    if (state.done === 1) {
      state.busy = true;
      f.say('hup');
      f.run('over', 0.75, (p) => o.pose(1 - p, 0.0, 0, 0.03 * Math.sin(p * Math.PI), 0, 0), { then: () => {
        f.say('lace');
        f.run('lace', 1.7, (p) => o.lace.geometry.setDrawRange(0, Math.floor((o.count * p) / 6) * 6), { ease: (p) => p, then: () => { state.done = 2; state.busy = false; state.says = 'Tied, with a double bow. It is standing on the last, waiting'; } });
      } });
      state.says = 'It has turned itself over';
      f.after(0.76, () => {});
      f.own.up = true;
      return;
    }
    // Down it gets, four steps, looks over the edge, and back.
    state.busy = true;
    f.say('hup');
    state.says = 'Off it goes';
    const HIGH = 0.0478;
    const spots = [[0.0, HIGH], [0.03, 0], [0.03, 0], [0.03, 0]];
    let last = -1;
    f.run('walk', 6.4, (p) => {
      const t = p * 6.4;
      if (t < 0.5) { const q = t / 0.5; o.pose(0, lerp(0, 0.0, q), lerp(0, 0.046, q), lerp(HIGH, 0, q * q) + 0.02 * Math.sin(q * Math.PI), 0, -0.2 * Math.sin(q * Math.PI)); return; }
      const w = clamp((t - 0.6) / 5);
      // Out along the front of the block, round, and home: a walk of short hops.
      const steps = 9, s = w * steps, k = Math.floor(s), q = s - k;
      if (k !== last && k < steps) { last = k; f.say('step', k); }
      const on = (k + smooth(q)) / steps;
      const look = Math.abs(on - 0.44) < 0.07 ? Math.sin(((on - 0.37) / 0.14) * Math.PI) : 0;
      const x = on < 0.5 ? lerp(0, 0.052, on / 0.5) : lerp(0.052, 0, (on - 0.5) / 0.5);
      const turn = on < 0.5 ? Math.PI / 2 * smooth(clamp(on * 6)) : lerp(Math.PI / 2, -Math.PI / 2, smooth(clamp((on - 0.5) * 7)));
      if (t < 5.6) { o.pose(0, x, 0.046 + 0.004 * Math.sin(on * TAU), 0.0065 * Math.sin(q * Math.PI) * (1 - look), turn, 0.28 * Math.sin(q * Math.PI) * (1 - look) + 0.4 * look); return; }
      const z = (t - 5.6) / 0.8;
      if (z > 0 && !state.up) { state.up = true; f.say('hup'); }
      o.pose(0, 0, lerp(0.046, 0, z), lerp(0, HIGH, smooth(z)) + 0.02 * Math.sin(z * Math.PI), lerp(-Math.PI / 2, 0, z), 0);
    }, { ease: (p) => p, then: () => { state.up = false; state.busy = false; state.done = 3; o.pose(0, 0, 0, HIGH); state.says = 'Back. A good boot knows when to stop. Again?'; } });
    void spots;
  },
  every(f) {
    const { own: o, state } = f;
    // Standing on the last between times, it taps its toe.
    if (state.done >= 1 && !f.tracks.has('walk') && !f.tracks.has('over') && o.up) o.pose(0, 0, 0, 0.0478, 0, state.done >= 2 && f.held ? 0.09 * Math.max(0, Math.sin(f.t * 6)) * (f.t % 3 < 1 ? 1 : 0) : 0);
  },
  left(f) { const { own: o, state } = f; for (const n of [...f.tracks.keys()]) f.forget(n); o.hammer.position.set(0.05, 0.0072, 0.016); o.hammer.rotation.set(0, 0.6, 0); Object.assign(state, { done: 0, busy: false, up: false, says: undefined }); o.up = false; o.nails.forEach((n) => { n.visible = false; }); o.sole.visible = false; o.lace.geometry.setDrawRange(0, 0); o.pose(1); },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.2, y - s * 0.34], [x - s * 0.18, y + s * 0.02], [x - s * 0.22, y + s * 0.16], [x + s * 0.02, y + s * 0.18], [x + s * 0.3, y + s * 0.18], [x + s * 0.3, y + s * 0.07], [x + s * 0.12, y - s * 0.02], [x + s * 0.04, y - s * 0.14], [x + s * 0.04, y - s * 0.34], [x - s * 0.2, y - s * 0.34]]);
    h.curve([[x - s * 0.23, y + s * 0.18], [x - s * 0.23, y + s * 0.26], [x - s * 0.08, y + s * 0.26], [x - s * 0.06, y + s * 0.21], [x + s * 0.32, y + s * 0.21]]);
    for (let k = 0; k < 4; k += 1) { h.line([x - s * 0.02, y - s * (0.28 - k * 0.075)], [x + s * 0.06, y - s * (0.245 - k * 0.075)], 1.1); h.line([x + s * 0.06, y - s * (0.28 - k * 0.075)], [x - s * 0.02, y - s * (0.245 - k * 0.075)], 1.1); }
    h.line([x + s * 0.16, y - s * 0.32], [x + s * 0.34, y - s * 0.12], 2);
    h.box(x + s * 0.09, y - s * 0.38, s * 0.13, s * 0.06);
  },
};
