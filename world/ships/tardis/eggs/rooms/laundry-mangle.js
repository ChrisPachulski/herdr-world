// A table mangle for one sock at a time, on the wash-house table. It is where the odd socks go. A sock is fed in,
// the handle turned, and what comes out the other side is a sock, but not that one: one with stars on, one a metre long and
// striped, one with question marks. Turn it until it gives a pair and it rings its bell, quite overcome.
import { THREE, TAU, hash, clamp, lerp, smooth, brass, iron, steel, wood, enamel, cloth, group, words, rope, turned, slab, join, gear, screw, foot, heightTex, canvasTex, FACE, SERIF } from './bits.js';
import { sheet, bend } from '../kit.js';

const NIP = 0.079;                                    // the height of the place between its rollers
const R = 0.0135, LONG = 0.074;                       // a roller
const N = 12, M = 64;
const HOLD = 0.02;                                    // how far round the roller the change is made
const SOCKS = [
  { says: 'Stars. It went in tartan', draw: (pen, w, h) => { pen.fillStyle = '#1E2A6A'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#F2D05A'; for (let k = 0; k < 60; k += 1) { const [x, y, r] = [hash(k * 3) * w, hash(k * 7) * h, 3 + 6 * hash(k)]; pen.beginPath(); for (let q = 0; q < 10; q += 1) pen.lineTo(x + Math.cos(q * 0.628 - 1.57) * r * (q % 2 ? 0.42 : 1), y + Math.sin(q * 0.628 - 1.57) * r * (q % 2 ? 0.42 : 1)); pen.fill(); } }, long: 1 },
  { says: 'That is not a sock, that is a scarf. Somebody will want it back', draw: (pen, w, h) => { const c = ['#5A2A40', '#C4943A', '#9C4A2A', '#6A7034', '#8E6070', '#A89470', '#D0A848', '#4E5A30']; for (let k = 0, y = 0; y < h; k += 1) { const t = 8 + 26 * hash(k * 3); pen.fillStyle = c[k % 8]; pen.fillRect(0, y, w, t); y += t; } }, long: 1.75 },
  { says: 'Question marks. It is not sure either', draw: (pen, w, h) => { pen.fillStyle = '#F0E6CC'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 28; k += 1) words(pen, '?', (k % 4 + 0.5 + (Math.floor(k / 4) % 2) * 0.35) * (w / 4), (Math.floor(k / 4) + 0.5) * (h / 7), 44, { color: k % 2 ? '#B8241C' : '#2A4A8A', style: '700' }); }, long: 1 },
  { says: 'It is a glove', draw: (pen, w, h) => { pen.fillStyle = '#8A2A24'; pen.fillRect(0, 0, w, h); pen.strokeStyle = 'rgba(40,8,8,0.6)'; pen.lineWidth = 3; for (let k = 0; k < 5; k += 1) { pen.beginPath(); pen.moveTo((k + 0.5) * (w / 5), h * 0.6); pen.lineTo((k + 0.5) * (w / 5), h); pen.stroke(); } pen.fillStyle = '#E8D8B0'; pen.fillRect(0, 0, w, h * 0.12); }, long: 0.7, glove: true },
  { says: 'Tartan. It is the other one! A pair. It has never done that before', pair: true, long: 1 },
];
const tartan = (pen, w, h) => { pen.fillStyle = '#1E4A32'; pen.fillRect(0, 0, w, h); for (const [c, at, t] of [['rgba(170,30,30,0.75)', 0.2, 0.2], ['rgba(20,30,80,0.7)', 0.62, 0.26], ['rgba(240,210,90,0.8)', 0.5, 0.03], ['rgba(240,240,230,0.7)', 0.05, 0.03]]) { pen.fillStyle = c; for (let k = -1; k < 3; k += 1) pen.fillRect((k + at) * w * 0.5, 0, t * w * 0.5, h); for (let k = 0; k < 8; k += 1) pen.fillRect(0, (k + at) * h * 0.14, w, t * h * 0.14); } };

export default {
  id: 'laundry-mangle',
  name: 'Where the odd socks go',
  room: 'laundry',
  place: { at: [2.44, -3.7, 8.32], turn: -0.6 },
  line: (f) => f.state.says ?? 'A mangle for one sock at a time',
  hold: { face: [0.32, -0.52, 0], size: 0.185, at: [0, 0.064, 0.012] },
  parts: { handle: (f) => (f.state.pairs ? 'Go on. It might do it again' : 'Turn it'), screwed: 'Pressure. It feels that enough already', sock: (f) => (f.state.n ? 'Warm, dry, and not the one that went in' : 'One sock, tartan. The other is somewhere') },
  sound: {
    crank: (s) => { for (let k = 0; k < 11; k += 1) { s.tick({ at: k * 0.15, loud: 0.24, pitch: 1150 + (k % 2) * 220 }); s.noise({ band: 420, q: 3, at: k * 0.15, for: 0.13, loud: 0.14 }); } s.tone({ wave: 'sawtooth', pitch: 330, to: 392, band: 1200, q: 8, for: 0.4, at: 0.35, loud: 0.12, rise: 0.12 }); s.tone({ wave: 'sawtooth', pitch: 311, to: 370, band: 1200, q: 8, for: 0.4, at: 1.02, loud: 0.12, rise: 0.12 }); },
    flop: (s) => { s.noise({ band: 420, to: 200, q: 0.8, for: 0.16, loud: 0.4 }); s.tone({ pitch: 784, to: 1047, for: 0.14, at: 0.05, loud: 0.16 }); },
    pair: (s) => { for (let k = 0; k < 9; k += 1) s.ring(1976, { at: k * 0.09, for: 0.5, loud: 0.26 }); [523, 659, 784, 1047].forEach((p, k) => s.tone({ wave: 'triangle', pitch: p, at: 0.9 + k * 0.11, for: 0.7, loud: 0.24 })); },
    screw: (s) => { for (let k = 0; k < 4; k += 1) s.noise({ band: 900 + k * 90, q: 6, at: k * 0.09, for: 0.08, loud: 0.2 }); s.thud({ at: 0.4, loud: 0.3, pitch: 160 }); },
  },
  make(f) {
    const cast = enamel(f, '#1E4A3A', { rough: 0.34, coat: 0.7, worn: 0.6, dirt: '#5A3418' });
    const metal = brass(f), bare = steel(f);
    // Two cast sides, pierced and scrolled, on a board; a bar over the top with its two pressure screws.
    f.put(slab(0.128, 0.098, 0.009, { round: 0.005, edge: 0.0022 }), wood(f, 'beech', { worn: 0.6 }), [0, 0.0055, 0], [-Math.PI / 2, 0, 0]);
    const side = new THREE.Shape();
    side.moveTo(-0.036, 0);
    side.bezierCurveTo(-0.034, 0.012, -0.022, 0.016, -0.017, 0.032);
    side.bezierCurveTo(-0.014, 0.05, -0.0195, 0.062, -0.0185, 0.085);
    side.bezierCurveTo(-0.018, 0.1, -0.01, 0.107, 0, 0.107);
    side.bezierCurveTo(0.01, 0.107, 0.018, 0.1, 0.0185, 0.085);
    side.bezierCurveTo(0.0195, 0.062, 0.014, 0.05, 0.017, 0.032);
    side.bezierCurveTo(0.022, 0.016, 0.034, 0.012, 0.036, 0);
    side.lineTo(0.024, 0);
    side.quadraticCurveTo(0, 0.022, -0.024, 0);
    const slot = new THREE.Path();
    slot.absellipse(0, 0.046, 0.0064, 0.0104, 0, TAU, true);
    side.holes.push(slot);
    for (const s of [-1, 1]) { const h = new THREE.Path(); h.absellipse(s * 0.0142, 0.0195, 0.0032, 0.0058, 0, TAU, true, s * -0.6); side.holes.push(h); }
    const casting = () => new THREE.ExtrudeGeometry(side, { depth: 0.0052, bevelEnabled: true, bevelSize: 0.0013, bevelThickness: 0.0013, bevelSegments: 3, curveSegments: 16 }).rotateY(Math.PI / 2);
    f.put(join([[casting(), [-0.0505, 0.0098, 0]], [casting(), [0.0453, 0.0098, 0]], [slab(0.094, 0.0088, 0.0125, { round: 0.003 }), [0, 0.1085, 0]], [new THREE.CylinderGeometry(0.0032, 0.0032, 0.094, 18), [0, 0.0262, 0], [0, 0, Math.PI / 2]]]), cast);
    f.put(slab(0.062, 0.0062, 0.0006, { round: 0.0006 }), brass(f, { map: canvasTex(620, 62, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'THE RETURN, No. 1', w / 2, h / 2, 40, { width: w * 0.92, spread: 0.12 }); }) }), [0, 0.1085, 0.0067]);
    const screwed = group(f, [0, 0.1128, 0]);
    f.put(join([[turned([[0.0028, -0.006], [0.0028, 0.006], [0.0052, 0.0068], [0.0062, 0.009], [0.0052, 0.0112], [0.0026, 0.0126], [0, 0.013]], { sides: 30 })], [rope([[-0.014, 0.0092, 0], [-0.006, 0.0088, 0], [0.006, 0.0088, 0], [0.014, 0.0092, 0]], (u) => 0.0018 + 0.0014 * Math.abs(u - 0.5) * 2, { segs: 18, sides: 12 })]]), metal, [0, 0, 0], [0, 0, 0], screwed);
    f.part('screwed', screwed, 0.002);
    // The rollers, sycamore, scrubbed pale, one over the other; their gears; the handle.
    const pale = wood(f, 'beech', { coat: 0.1, rough: 0.7, worn: 0.5, dirt: '#8A6A44' });
    const roll = () => turned([[0, -LONG / 2 - 0.0085], [0.0042, -LONG / 2 - 0.0085], [0.0042, -LONG / 2 - 0.001], [R * 0.9, -LONG / 2], [R, -LONG / 2 + 0.0015], [R, LONG / 2 - 0.0015], [R * 0.9, LONG / 2], [0.0042, LONG / 2 + 0.001], [0.0042, LONG / 2 + 0.0085], [0, LONG / 2 + 0.0085]], { sides: 48, flat: false }).rotateZ(-Math.PI / 2);
    const rollers = [1, -1].map((s) => { const g = group(f, [0, NIP + s * (R + 0.0006), 0]); f.put(roll(), pale, [0, 0, 0], [0, 0, 0], g); f.put(gear(R * 1.06, 22, 0.0042, 0.2, 5).rotateZ(-Math.PI / 2), iron(f, { ink: '#6A6A6E', rough: 0.4 }), [0.0535, 0, 0], [s > 0 ? 0 : 0.142, 0, 0], g); return g; });
    const handle = group(f, [0.0588, NIP - R - 0.0006, 0]);
    f.put(join([[rope([[0, 0, 0], [0.0045, 0, 0], [0.0062, 0.0075, 0], [0.0062, 0.034, 0], [0.0095, 0.0395, 0]], (u) => 0.0026 - 0.0006 * Math.sin(u * Math.PI), { segs: 26, sides: 12 })], [turned([[0.0035, 0], [0.0042, 0.0008], [0.0035, 0.0022]], { sides: 22 }), [0.0085, 0.0395, 0], [0, 0, -Math.PI / 2]]]), bare, [0, 0, 0], [0, 0, 0], handle);
    f.put(turned([[0, 0], [0.0036, 0.0004], [0.0052, 0.0032], [0.0044, 0.0092], [0.0056, 0.0166], [0.0046, 0.0212], [0, 0.0222]], { sides: 30 }), wood(f, 'rosewood', { coat: 0.8 }), [0.0108, 0.0395, 0], [0, 0, -Math.PI / 2], handle);
    f.part('handle', handle, 0.005);
    // A bell on the side, for when it does well.
    const bell = group(f, [-0.0535, 0.096, 0.0]);
    f.put(join([[turned([[0.0092, 0], [0.0098, 0.0008], [0.0082, 0.0028], [0.0062, 0.0066], [0.0026, 0.0086], [0, 0.009]], { sides: 36 }), [-0.0035, 0, 0], [0, 0, Math.PI / 2]], [new THREE.SphereGeometry(0.0018, 12, 10), [-0.0016, -0.0036, 0]]]), Object.assign(metal), [0, 0, 0], [0, 0, 0], bell);
    // The table it feeds from, and the basket it falls into.
    f.put(join([[slab(0.082, 0.034, 0.003, { round: 0.002 }), [0, NIP - 0.0042, 0.0335], [-Math.PI / 2 - 0.06, 0, 0]], [slab(0.082, 0.032, 0.003, { round: 0.002 }), [0, NIP - 0.0082, -0.0335], [-Math.PI / 2 + 0.26, 0, 0]]]), wood(f, 'beech', { worn: 0.6 }));
    // The sock: a flat knitted thing that goes in at the front, thins between the rollers and comes out behind.
    const knit = heightTex(256, 512, (pen, w, h) => { pen.lineWidth = 2.6; for (let y = 0; y < 64; y += 1) for (let x = 0; x < 26; x += 1) for (const s of [-1, 1]) { pen.strokeStyle = 'rgba(236,236,236,0.8)'; pen.beginPath(); pen.moveTo(x * 10 + 5 + s * 4, y * 8); pen.quadraticCurveTo(x * 10 + 5 + s * 4.4, y * 8 + 5, x * 10 + 5, y * 8 + 9); pen.stroke(); } });
    const wool = (draw) => cloth(f, '#FFFFFF', { map: canvasTex(256, 512, draw), height: knit, deep: 0.0007, soft: 0.8 });
    const wools = [wool(tartan), ...SOCKS.slice(0, 4).map((s) => wool(s.draw))];
    // Across the sock at v along it: its outline, foot and heel and cuff, or a hand.
    const outline = (glove) => (u, v) => { const x = u - 0.5; if (glove) { const spread = 0.019 * (v < 0.5 ? 0.8 + 0.3 * v : 1.05); const gap = v > 0.62 ? Math.max(0, Math.cos(x * 4 * TAU + Math.PI)) * 0.0 : 0; return [x * 2 * spread * (1 - gap) + (v > 0.35 && v < 0.6 && u > 0.92 ? 0.0085 * Math.sin((v - 0.35) * 4 * Math.PI) : 0), 0]; } const foot_ = smooth(clamp((v - 0.56) / 0.12)), wide = v > 0.94 ? Math.sqrt(Math.max(0, 1 - ((v - 0.94) / 0.062) ** 2)) : 1; return [x * 0.026 * (1 + 0.1 * Math.sin(v * 3)) * wide + foot_ * 0.0045 + 0.007 * Math.exp(-(((v - 0.6) / 0.07) ** 2)) * (u - 0.5 < 0 ? -1.2 : 0), 0]; };
    // Where a point goes that is s metres along the way: in over the board, round the back of the lower roller, out beneath
    // it, down to the baseboard and over its edge.
    const low = NIP - 2 * R - 0.0012, turn = Math.PI * (R + 0.0006), slope = Math.hypot(low - 0.0135, 0.034);
    const way = (s) => {
      if (s < -0.018) return [NIP - 0.0008 + (s + 0.018) * -0.06, -s];
      if (s < 0) return [NIP, -s];
      if (s < turn) { const a = s / (R + 0.0006); return [NIP - (R + 0.0006) * (1 - Math.cos(a)), -(R + 0.0006) * Math.sin(a)]; }
      const q = s - turn;
      if (q < slope) { const p = q / slope; return [lerp(low, 0.0135, p ** 1.25), 0.034 * p]; }
      if (q < slope + 0.0165) return [0.0135, 0.034 + q - slope];
      return [0.0135 - (q - slope - 0.0165), 0.0505 + 0.0008];
    };
    const DONE = turn + slope + 0.012;
    const socks = [0, 1].map(() => { const geometry = sheet(() => [0, 0, 0], N, M); return [0, 1].map((k) => { const m = f.put(k ? geometry.clone() : geometry, wools[0], [0, 0, 0]); f.part('sock', m); return m; }); });
    f.own = { rollers, handle, socks, wools, outline, way, bell, screwed, spin: 0 };
    // What goes in stops behind the roller, and what comes out starts there: nobody has ever seen the change.
    const HID = turn * 0.5;
    f.own.lay = (pair, from, long, glove, side_ = 0, out = false) => pair.forEach((mesh, k) => {
      const at = outline(glove);
      bend(mesh.geometry, (u, v) => {
        const raw = from - v * 0.075 * long, s = out ? Math.max(HID, raw) : Math.min(HID, raw);
        const [y, z] = way(s), [y2, z2] = way(s + 0.0005);
        const l = Math.hypot(y2 - y, z2 - z) || 1, [ny, nz] = [-(z2 - z) / l, (y2 - y) / l];
        const tight = s > -0.02 && s < turn ? smooth(clamp((s + 0.02) / 0.012)) * smooth(clamp((turn + 0.008 - s) / 0.012)) : 0;
        const [x] = at(k ? u : 1 - u, v);
        const fat = (0.0016 + 0.0009 * Math.sin(v * 9 + 1)) * (1 - 0.9 * tight) * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 4));
        const push = s > turn ? (k ? 0.35 : -1) * -fat * -1 : (k ? -0.15 : 1) * fat;
        return [x * (1 + 0.14 * tight) + side_ + 0.0009 * Math.sin(v * 14) * (1 - tight), y + ny * push, z + nz * push];
      }, N, M);
    });
    f.own.DONE = DONE;
    socks[1].forEach((m) => { m.visible = false; });
    f.own.lay(socks[0], -0.004, 0.62, false);
    f.own.shape = socks[0];
    Object.assign(f.state, { n: 0, pairs: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'screwed') { f.say('screw'); f.run('screw', 0.5, (p) => { o.screwed.rotation.y = p * TAU * 0.75; o.screwed.position.y = 0.1128 - 0.0008 * Math.sin(p * Math.PI); }); return; }
    if (state.busy) return;
    state.busy = true;
    const kind = SOCKS[state.n % SOCKS.length];
    const old = state.n % SOCKS.length ? SOCKS[(state.n - 1) % SOCKS.length] : { long: 1 };
    const [a, b] = o.socks;
    const wool = kind.pair ? o.wools[0] : o.wools[1 + (state.n % SOCKS.length)];
    f.say('crank');
    const from = o.spin;
    f.run('crank', 1.75, (p) => {
      o.spin = from + p * TAU * 2;
      // What went in goes in to its end; what comes out was never the same thing.
      const inn = lerp(-0.004, 0.075 + HOLD, clamp(p * 1.7));
      a.forEach((m) => { m.visible = p < 0.6; });
      if (p < 0.6) o.lay(a, inn, state.n ? Math.min(1, old.long) * 0.8 : 0.62, !!old.glove);
      b.forEach((m) => { m.visible = p > 0.24; m.material = wool; });
      if (p > 0.24) o.lay(b, lerp(HOLD, o.DONE + 0.075 * (kind.long - 1), clamp((p - 0.24) / 0.76)), kind.long, kind.glove, 0, true);
    }, { ease: (p) => p, then: () => {
      state.busy = false;
      state.n += 1;
      f.say(kind.pair ? 'pair' : 'flop');
      state.says = kind.says;
      if (kind.pair) { state.pairs += 1; a.forEach((m) => { m.visible = true; m.material = o.wools[0]; }); o.lay(a, o.DONE, 1, false, 0.021, true); o.lay(b, o.DONE, 1, false, -0.0165, true); f.run('bell', 1.2, (p) => { o.bell.rotation.z = Math.sin(p * 60) * 0.4 * (1 - p); }); }
      else { const now = state.n; f.after(2.6, () => { if (state.busy || !f.held || state.n !== now) return; const mats = wool; a.forEach((m) => { m.material = mats; m.visible = true; }); f.run('back', 0.5, (p) => { b.forEach((m) => { m.visible = p < 0.5; }); o.lay(a, lerp(-0.03, -0.004, p), 0.8 * Math.min(1, kind.long), kind.glove); }); state.says = kind.says + '. In it goes again'; }); }
      if (kind.pair) f.after(4.5, () => { if (state.busy) return; b.forEach((m) => { m.visible = false; }); a.forEach((m) => { m.visible = true; }); o.lay(a, -0.004, 0.62, false); state.says = 'It has kept the other one'; });
    } });
    state.says = 'Mind your fingers';
  },
  every(f) {
    const { own: o } = f;
    o.rollers[0].rotation.x = o.spin;
    o.rollers[1].rotation.x = -o.spin;
    o.handle.rotation.x = -o.spin + 0.5;
  },
  left(f) { const { own: o, state } = f; f.stop('crank'); state.busy = false; state.says = undefined; f.after(0.6, () => { if (f.held) return; state.n = 0; const [a, b] = o.socks; b.forEach((m) => { m.visible = false; }); a.forEach((m) => { m.visible = true; m.material = o.wools[0]; }); o.lay(a, -0.004, 0.62, false); }); },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.34, y + s * 0.28, s * 0.62, s * 0.06);
    for (const k of [-1, 1]) h.curve([[x + k * s * 0.24 - s * 0.03, y + s * 0.28], [x + k * s * 0.22 - s * 0.03, y], [x + k * s * 0.24 - s * 0.03, y - s * 0.28]], 2);
    h.line([x - s * 0.29, y - s * 0.28], [x + s * 0.23, y - s * 0.28]);
    h.box(x - s * 0.24, y - s * 0.15, s * 0.42, s * 0.1);
    h.box(x - s * 0.24, y - s * 0.04, s * 0.42, s * 0.1);
    h.curve([[x + s * 0.22, y], [x + s * 0.36, y], [x + s * 0.36, y - s * 0.16], [x + s * 0.43, y - s * 0.16]]);
    h.curve([[x - s * 0.12, y - s * 0.04], [x - s * 0.13, y + s * 0.17], [x - s * 0.06, y + s * 0.23], [x + s * 0.08, y + s * 0.22], [x + s * 0.06, y + s * 0.15], [x + s * 0.01, y + s * 0.13], [x + s * 0.01, y - s * 0.04]]);
    h.shade(x - s * 0.11, y, s * 0.11, s * 0.14, 4);
  },
};
