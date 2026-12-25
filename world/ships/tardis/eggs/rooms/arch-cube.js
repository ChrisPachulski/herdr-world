// A travelling architect's model on the bench in the reconfiguration room: a box the size of a fist with brass
// edges. Pressed, its sides fall open on hinges and there is a room in it, larger than the box, lamp lit, and on
// that room's floor a box with brass edges. Press that one and it is the box, and there is a room in it: a
// study, a swimming bath, an orchard under a painted sky. The third has the first one standing in it.
import { THREE, TAU, hash, clamp, lerp, smooth, brass, copper, wood, glass, group, words, rope, turned, slab, join, screw, foot, heightTex, canvasTex, unpointed, FACE, SERIF } from './bits.js';
import { sheet, tint, script } from '../kit.js';

const S = 0.058;                                      // the box, edge to edge
const SAYS = ['A study. The kettle has just boiled', 'A swimming bath. It is where the library was', 'An orchard, and it is evening there', 'A box, with a room in it, with a box in it'];

export default {
  id: 'arch-cube',
  name: 'A box with a bigger room in it',
  room: 'reconfiguration',
  place: { at: [-3.6, -3.7, 3.6], turn: 1.35 },
  line: (f) => f.state.says ?? 'An architect’s model, folded. Press the catch',
  hold: { face: [0.5, -0.62, 0], size: 0.142, at: [0, 0.03, 0] },
  parts: { box: (f) => (f.state.deep >= 0 ? 'Fold it away' : 'The catch'), inner: (f) => (f.state.deep % 3 === 2 ? 'That is the one you are holding' : 'Another box. Press that one, then') },
  sound: {
    open: (s) => { s.tick({ loud: 0.5, pitch: 2300 }); for (let k = 0; k < 5; k += 1) { s.noise({ band: 620 - k * 40, q: 2, for: 0.18, at: 0.1 + k * 0.11, loud: 0.2 }); s.thud({ at: 0.24 + k * 0.11, loud: 0.26, pitch: 210 - k * 14 }); } s.ring(523, { at: 0.75, for: 1.8, loud: 0.13 }); },
    deeper: (s, n) => { const base = [196, 220, 262][n % 3]; s.tone({ pitch: base, to: base * 2, for: 1.5, loud: 0.3, rise: 0.4 }); s.tone({ pitch: base * 1.5, to: base * 3, for: 1.5, loud: 0.16, rise: 0.5 }); s.noise({ band: 260, to: 1500, q: 2, for: 1.4, loud: 0.26, rise: 0.6 }); for (let k = 0; k < 4; k += 1) s.thud({ at: 1.05 + k * 0.09, loud: 0.22, pitch: 220 - k * 12 }); s.ring(base * 4, { at: 1.5, for: 1.8, loud: 0.15 }); },
    shut: (s) => { for (let k = 0; k < 5; k += 1) s.thud({ at: k * 0.08, loud: 0.26, pitch: 170 + k * 16 }); s.tick({ at: 0.5, loud: 0.5, pitch: 1500 }); },
    kettle: (s) => { s.noise({ band: 2400, to: 3300, q: 8, for: 1.1, loud: 0.16, rise: 0.5 }); },
    water: (s) => { for (let k = 0; k < 9; k += 1) s.tone({ pitch: 420 + 300 * hash(k), to: 800 + 400 * hash(k * 3), at: k * 0.12, for: 0.08, loud: 0.09 }); },
    bird: (s) => { for (let k = 0; k < 6; k += 1) s.tone({ pitch: 2100 + 500 * hash(k), to: 2900 - 400 * hash(k * 5), at: k * 0.15 + (k > 2 ? 0.3 : 0), for: 0.09, loud: 0.1 }); },
  },
  make(f) {
    const metal = brass(f), dark = wood(f, 'walnut', { coat: 0.7 });
    // One box: a floor, four sides on hinges and a lid on the back one; each side panelled, with brass corners.
    const carved = heightTex(512, 512, (pen, w) => { pen.strokeStyle = '#181818'; pen.lineWidth = 12; pen.strokeRect(46, 46, w - 92, w - 92); pen.strokeStyle = '#E8E8E8'; pen.lineWidth = 6; pen.strokeRect(58, 58, w - 116, w - 116); script(pen, w / 2, w / 2, w * 0.3, 41, { ink: '#0C0C0C', weight: 1.6 }); });
    const face = wood(f, 'walnut', { height: carved, deep: 0.0012, coat: 0.7 });
    const lined = f.finish({ ink: '#3A1E14', rough: 0.8, worn: 0.3 });
    const T = 0.0026;
    const side = () => { const g = new THREE.Group(); const put = (geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) => f.put(geometry, material, at, turn, g); put(slab(S - 0.001, S - 0.001, T, { round: 0.0012, edge: 0.0005 }), face, [0, S / 2, T / 2]); put(new THREE.PlaneGeometry(S * 0.9, S * 0.9), lined, [0, S / 2, -0.0001], [0, Math.PI, 0]);
      put(join([[new THREE.BoxGeometry(S, 0.0036, 0.0036), [0, 0.0018, T / 2 + 0.0002]], [new THREE.BoxGeometry(S, 0.0036, 0.0036), [0, S - 0.0018, T / 2 + 0.0002]], ...[-1, 1].map((s) => [new THREE.BoxGeometry(0.0034, S - 0.0004, 0.0038), [s * (S / 2 - 0.0018), S / 2, T / 2 + 0.0002]]), ...[-1, 1].flatMap((x) => [0, 1].map((y) => [new THREE.SphereGeometry(0.0009, 8, 5), [x * (S / 2 - 0.0018), y ? S - 0.0018 : 0.0018, T / 2 + 0.002], [0, 0, 0], [1, 1, 0.5]]))]), metal); return g; };
    const boxOf = (parent) => {
      const box = group(f, [0, 0, 0], [0, 0, 0], parent);
      f.put(slab(S, S, T, { round: 0.0012, edge: 0.0005 }), dark, [0, T / 2, 0], [-Math.PI / 2, 0, 0], box);
      const walls = [0, 1, 2, 3].map((k) => { const hinge = group(f, [Math.sin((k * TAU) / 4) * (S / 2 - T), T, Math.cos((k * TAU) / 4) * (S / 2 - T)], [0, (k * TAU) / 4, 0], box); const leaf = group(f, [0, 0, 0], [0, 0, 0], hinge); leaf.add(side()); return leaf; });
      const lid = group(f, [0, S - T, 0], [0, 0, 0], walls[2]);
      const top = side();
      top.rotation.x = 0;
      lid.add(top);
      // The catch: a button in the front one.
      const catchAt = group(f, [0, S * 0.5, T + 0.0006], [Math.PI / 2, 0, 0], walls[0]);
      f.put(turned([[0, 0.0022], [0.0034, 0.002], [0.0044, 0.0009], [0.0046, 0]], { sides: 28 }), metal, [0, 0, 0], [0, 0, 0], catchAt);
      const set = (v) => { const each = (k) => smooth(clamp(v * 1.7 - k * 0.17)); walls.forEach((leaf, k) => { leaf.rotation.x = each([1, 2, 3, 2.4][k]) * (Math.PI / 2 - 0.012); }); lid.rotation.x = -Math.PI / 2 + each(0) * (Math.PI / 2 + (each(3) * 0.0)); };
      set(0);
      return { box, set, catchAt };
    };
    // Three rooms, built true and large and shrunk to stand on the box's floor: each a floor, two low walls, and what is in it.
    const M = S / 2 - T - 0.0006;
    const paintable = f.finish({ tinted: true, rough: 0.7, worn: 0.15, soft: 0.2 });
    const shiny = f.finish({ tinted: true, rough: 0.24, coat: 0.8, worn: 0.1 });
    const block = (w, h, d, c, at, turn) => [tint(new THREE.BoxGeometry(w, h, d), c), at, turn];
    const roomOf = (parent) => { const g = group(f, [0, T, 0], [0, 0, 0], parent); return g; };
    const walls = (g, map, high) => { for (const [at, turn] of [[[0, high / 2, -M], 0], [[-M, high / 2, 0], Math.PI / 2]]) { f.put(new THREE.PlaneGeometry(M * 2, high), f.finish({ map, rough: 0.85, worn: 0.1, side: THREE.DoubleSide }), at, [0, turn, 0], g); } };
    const study = (parent) => {
      const g = roomOf(parent);
      const high = 0.046;
      f.put(new THREE.PlaneGeometry(M * 2, M * 2).rotateX(-Math.PI / 2), wood(f, 'oak'), [0, 0.0004, 0], [0, 0, 0], g);
      walls(g, canvasTex(384, 320, (pen, w, h) => { pen.fillStyle = '#2E4A3E'; pen.fillRect(0, 0, w, h); pen.fillStyle = 'rgba(210,180,110,0.35)'; for (let k = 0; k < 90; k += 1) { const [x, y] = [((k % 10) + 0.5 + (Math.floor(k / 10) % 2) * 0.5) * (w / 10), Math.floor(k / 10) * 26 + 14]; pen.beginPath(); pen.arc(x, y, 4.5, 0, TAU); pen.fill(); pen.fillRect(x - 1, y, 2, 11); } pen.fillStyle = '#5A3420'; pen.fillRect(0, h * 0.72, w, h * 0.28); pen.fillStyle = '#7A4A2C'; for (let k = 0; k < 8; k += 1) pen.fillRect(k * 48 + 6, h * 0.77, 36, h * 0.18); }), high);
      const bits = [];
      // Shelves of books, a desk and its chair, a wingback, a stove with its kettle, a ladder.
      for (let row = 0; row < 5; row += 1) { bits.push(block(0.024, 0.0008, 0.005, '#6A3E22', [-0.008, 0.0045 + row * 0.0072, -M + 0.0028])); let x = -0.0192; for (let k = 0; x < 0.003; k += 1) { const w = 0.0009 + 0.0011 * hash(row * 31 + k), h = 0.0042 + 0.0018 * hash(row * 17 + k * 3); bits.push(block(w * 0.9, h, 0.0036, ['#7A2A22', '#2A4A6A', '#6A5A2A', '#3A5A3A', '#8A6A4A', '#4A2A4A'][Math.floor(hash(row * 7 + k * 5) * 6)], [x + w / 2, 0.0049 + row * 0.0072 + h / 2, -M + 0.0032])); x += w; } }
      for (const x of [-0.0202, 0.0042]) bits.push(block(0.0009, 0.038, 0.0052, '#5A3018', [x, 0.019, -M + 0.0028]));
      bits.push(block(0.019, 0.0011, 0.0095, '#7A4426', [0.013, 0.0098, -0.0135]));
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bits.push(block(0.0011, 0.0095, 0.0011, '#5A3018', [0.013 + x * 0.0085, 0.0048, -0.0135 + z * 0.0038]));
      bits.push(block(0.0048, 0.0003, 0.0034, '#F0E6CC', [0.012, 0.0105, -0.013], [0, 0.3, 0]), block(0.0036, 0.0002, 0.0026, '#E4D8B8', [0.0162, 0.0105, -0.0122], [0, -0.2, 0]));
      bits.push([tint(new THREE.CylinderGeometry(0.011, 0.011, 0.0004, 40), '#7A2430'), [-0.0045, 0.0007, 0.0075]], [tint(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0005, 40), '#C89A54'), [-0.0045, 0.0008, 0.0075]], [tint(new THREE.CylinderGeometry(0.0072, 0.0072, 0.0006, 40), '#2A3A5A'), [-0.0045, 0.0009, 0.0075]]);
      f.put(join(bits), paintable, [0, 0, 0], [0, 0, 0], g);
      f.put(join([[tint(slab(0.0105, 0.0165, 0.0032, { round: 0.0026 }), '#8A3422'), [-0.0165, 0.0108, 0.0066], [-0.14, 0.9, 0]], [tint(slab(0.0098, 0.0092, 0.0042, { round: 0.0014 }), '#A04630'), [-0.0132, 0.0058, 0.0092], [Math.PI / 2, 0, -0.9]], ...[-1, 1].map((s) => [tint(new THREE.CapsuleGeometry(0.0013, 0.0066, 6, 12), '#8A3422'), [-0.0132 + s * 0.0033, 0.0086, 0.0092 - s * 0.0042], [Math.PI / 2, 0, -0.9]]),
        [tint(turned([[0, 0], [0.0044, 0], [0.005, 0.001], [0.0046, 0.0105], [0.0052, 0.0112], [0, 0.0118]], { sides: 22 }), '#2A2A2C'), [-0.0212, 0, -0.0135]], [tint(new THREE.CylinderGeometry(0.0011, 0.0011, 0.034, 14), '#2A2A2C'), [-0.0212, 0.028, -0.0155]], [tint(turned([[0, 0], [0.0026, 0.0002], [0.0029, 0.0014], [0.0017, 0.0029], [0.0006, 0.0035], [0, 0.0036]], { sides: 18 }), '#B86A3A'), [-0.0212, 0.0118, -0.0128]]]), shiny, [0, 0, 0], [0, 0, 0], g);
      const fire = f.finish({ ink: '#FF8A2A', glow: '#FF6A14', bright: 1.6, worn: 0 });
      f.put(new THREE.PlaneGeometry(0.0046, 0.0036), fire, [-0.0165, 0.0052, -0.0115], [0, 0.95, 0], g).position.set(-0.0176, 0.0054, -0.0104);
      const lamp = f.finish({ ink: '#FFE6B0', glow: '#FFC46A', bright: 1.2, worn: 0, side: THREE.DoubleSide });
      f.put(turned([[0.0036, 0], [0.0018, 0.0038]], { sides: 20 }), lamp, [0.0196, 0.0148, -0.0145], [0, 0, 0], g);
      f.put(new THREE.CylinderGeometry(0.0004, 0.0009, 0.0056, 10), metal, [0.0196, 0.013, -0.0145], [0, 0, 0], g);
      const light = f.halo('#FFC878', 0.03);
      light.position.set(0.0196, 0.0165, -0.0138);
      g.add(light);
      const steam = f.halo('#FFF0DC', 0.01);
      g.add(steam);
      g.userData.stir = (t, on) => { light.set(on * 0.6, 0.034); steam.position.set(-0.0186, 0.0158 + 0.006 * ((t * 0.5) % 1), -0.0128); steam.set(on * 0.25 * (1 - ((t * 0.5) % 1)), 0.004 + 0.007 * ((t * 0.5) % 1)); fire.uniforms.uGlow.value.set('#FF6A14').multiplyScalar(on * (1.3 + 0.4 * Math.sin(t * 13) * Math.sin(t * 7.3))); };
      return g;
    };
    const bath = (parent) => {
      const g = roomOf(parent);
      const high = 0.04;
      const tiles = canvasTex(384, 320, (pen, w, h) => { pen.fillStyle = '#E8F0EA'; pen.fillRect(0, 0, w, h); for (let y = 0; y < 14; y += 1) for (let x = 0; x < 16; x += 1) { pen.fillStyle = y === 8 ? ['#1E6A8A', '#E8B84A'][x % 2] : y > 8 ? `hsl(188, 46%, ${34 + 12 * hash(x * 3 + y * 7)}%)` : `hsl(150, 20%, ${84 + 8 * hash(x + y * 9)}%)`; pen.fillRect(x * 24 + 1.5, y * 23 + 1.5, 21, 20); } });
      walls(g, tiles, high);
      const water = f.finish({ ink: '#1E9AA8', rough: 0.05, coat: 1, worn: 0, glow: '#1AA0A8', bright: 0.3, height: null });
      const pool = [0.0155, 0.017];
      const lip = new THREE.Shape([[-M, -M], [M, -M], [M, M], [-M, M]].map(([x, y]) => new THREE.Vector2(x, y)));
      lip.holes.push(new THREE.Path([[-pool[0] + 0.003, -pool[1]], [-pool[0] + 0.003, pool[1]], [pool[0] + 0.003, pool[1]], [pool[0] + 0.003, -pool[1]]].map(([x, y]) => new THREE.Vector2(x, y))));
      f.put(new THREE.ExtrudeGeometry(lip, { depth: 0.0046, bevelEnabled: false }).rotateX(-Math.PI / 2), f.finish({ ink: '#DDE6DA', rough: 0.3, coat: 0.8, worn: 0.15 }), [0, 0.0002, 0], [0, 0, 0], g);
      const top = f.put(sheet((u, v) => [0.003 + (u - 0.5) * 2 * pool[0], 0, (v - 0.5) * 2 * pool[1]], 16, 16), water, [0, 0.0034, 0], [0, 0, 0], g);
      const bits = [];
      for (const x of [-0.0195, 0.0225]) for (let k = 0; k < 4; k += 1) bits.push([tint(turned([[0.0021, 0], [0.0017, 0.0012], [0.0014, 0.003], [0.0013, 0.024], [0.0021, 0.0268], [0.0021, 0.028]], { sides: 16 }), '#F0EEE4'), [x, 0.0046, -0.018 + k * 0.0122]]);
      for (const x of [-0.0195, 0.0225]) bits.push(block(0.0044, 0.0024, M * 1.9, '#E6E2D2', [x, 0.0338, 0]));
      // A diving board, a ring, a towel, a duck.
      bits.push(block(0.0056, 0.0007, 0.016, '#C8A06A', [0.004, 0.0118, -0.0168]), block(0.0062, 0.0066, 0.0036, '#8AA0A4', [0.004, 0.0078, -0.0228]));
      bits.push([tint(new THREE.TorusGeometry(0.0033, 0.0011, 8, 20), '#D8402A'), [-0.0178, 0.012, -M + 0.0018]]);
      bits.push(block(0.0052, 0.0005, 0.0092, '#E8C84A', [-0.0172, 0.0051, 0.0135], [0, 0.2, 0]));
      f.put(join(bits), shiny, [0, 0, 0], [0, 0, 0], g);
      const duck = f.put(join([[tint(new THREE.SphereGeometry(1, 12, 8), '#F6CC2A'), [0, 0.0008, 0], [0, 0, 0], [0.0015, 0.0012, 0.0021]], [tint(new THREE.SphereGeometry(0.0011, 10, 8), '#F6CC2A'), [0, 0.0026, 0.0011]], [tint(new THREE.ConeGeometry(0.0004, 0.0009, 7), '#E8741A'), [0, 0.0025, 0.0023], [Math.PI / 2, 0, 0]]]), shiny, [0, 0.0036, 0], [0, 0, 0], g);
      const shine = f.halo('#6AF0E8', 0.05);
      shine.position.set(0.003, 0.007, 0);
      g.add(shine);
      const wave = (t) => (u, v) => 0.00035 * Math.sin(u * 13 + t * 2.1) + 0.0003 * Math.sin(v * 17 - t * 1.7 + u * 4);
      g.userData.stir = (t, on) => { const y = wave(t), p = top.geometry.attributes.position; for (let j = 0, k = 0; j <= 16; j += 1) for (let i = 0; i <= 16; i += 1, k += 1) p.setY(k, y(i / 16, j / 16)); p.needsUpdate = true; top.geometry.computeVertexNormals(); shine.set(on * 0.32, 0.045); duck.position.set(0.003 + Math.sin(t * 0.4) * 0.008, 0.0036 + 0.0003 * Math.sin(t * 2), Math.cos(t * 0.4) * 0.009); duck.rotation.set(0.06 * Math.sin(t * 2.2), t * 0.4 + Math.PI / 2, 0); };
      return g;
    };
    const orchard = (parent) => {
      const g = roomOf(parent);
      const high = 0.05;
      walls(g, canvasTex(512, 480, (pen, w, h) => { const sky = pen.createLinearGradient(0, 0, 0, h); [['0', '#1E2A5A'], ['0.45', '#8A4A7A'], ['0.72', '#F0905A'], ['1', '#F8D48A']].forEach(([a, c]) => sky.addColorStop(+a, c)); pen.fillStyle = sky; pen.fillRect(0, 0, w, h); pen.fillStyle = '#FFF6D8'; for (let k = 0; k < 60; k += 1) pen.fillRect(hash(k * 3) * w, hash(k * 7) * h * 0.4, 2, 2); pen.fillStyle = '#F8EAC8'; pen.beginPath(); pen.arc(w * 0.72, h * 0.22, 26, 0, TAU); pen.fill(); for (const [base, tone] of [[0.8, '#7A4A5A'], [0.88, '#4A3A4A']]) { pen.fillStyle = tone; pen.beginPath(); pen.moveTo(0, h); for (let x = 0; x <= w; x += 8) pen.lineTo(x, h * (base - 0.05 * Math.sin(x * 0.014 + base * 9) - 0.02 * Math.sin(x * 0.05))); pen.lineTo(w, h); pen.fill(); } }), high);
      f.put(sheet((u, v) => [(u - 0.5) * 2 * M, 0.0014 + 0.0011 * Math.sin(u * 7 + 1) * Math.sin(v * 5 + 2), (v - 0.5) * 2 * M], 22, 22), f.finish({ rough: 0.95, soft: 0.6, worn: 0.1, side: THREE.DoubleSide, map: canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#4A6A2E'; pen.fillRect(0, 0, w, w); for (let k = 0; k < 1500; k += 1) { pen.strokeStyle = `hsl(${76 + 34 * hash(k)}, 44%, ${22 + 26 * hash(k * 3)}%)`; const [x, y] = [hash(k * 5) * w, hash(k * 7) * w]; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 2, y - 5); pen.stroke(); } pen.strokeStyle = '#B89A6A'; pen.lineWidth = 15; pen.beginPath(); pen.moveTo(w * 0.86, w); pen.bezierCurveTo(w * 0.75, w * 0.6, w * 0.4, w * 0.7, w * 0.46, 0); pen.stroke(); }) }), [0, 0, 0], [0, 0, 0], g);
      const trunks = [], leaves = [], fruit = [];
      [[-0.0155, -0.013, 1.12], [0.0145, -0.0165, 0.94], [-0.0185, 0.0105, 0.82], [0.0185, 0.0035, 0.86]].forEach(([x, z, k], n) => {
        trunks.push([tint(rope([[x, 0, z], [x + 0.0008, 0.0085 * k, z], [x - 0.0006, 0.0165 * k, z + 0.0006]], (u) => (0.0015 - 0.0006 * u) * k * (1 + 0.6 * (1 - u) ** 5), { segs: 10, sides: 8 }), '#5A3E2A')]);
        for (let q = 0; q < 4; q += 1) { const a = q * 1.6 + n; trunks.push([tint(rope([[x, 0.0125 * k, z], [x + Math.cos(a) * 0.004 * k, 0.0172 * k, z + Math.sin(a) * 0.004 * k], [x + Math.cos(a) * 0.0066 * k, 0.0222 * k, z + Math.sin(a) * 0.0066 * k]], (u) => 0.0007 * k * (1 - 0.6 * u), { segs: 6, sides: 6 }), '#5A3E2A')]); }
        for (let q = 0; q < 26; q += 1) { const a = hash(q * 3 + n) * TAU, r = 0.0088 * k * Math.sqrt(hash(q * 5 + n)), y = (0.0195 + 0.0078 * hash(q * 7 + n)) * k; leaves.push([tint(new THREE.IcosahedronGeometry((0.0021 + 0.0016 * hash(q * 9)) * k, q % 3 ? 0 : 1), `hsl(${16 + 30 * hash(q * 11 + n)}, 68%, ${34 + 22 * hash(q * 13)}%)`), [x + Math.cos(a) * r, y - r * r * 16, z + Math.sin(a) * r], [hash(q) * 3, hash(q * 2) * 3, 0], [1, 0.8, 1]]); if (q % 5 === 0) fruit.push([tint(new THREE.SphereGeometry(0.0008, 8, 6), '#E8D2F0'), [x + Math.cos(a) * r * 1.1, y - 0.0035 * k, z + Math.sin(a) * r * 1.1]]); }
      });
      trunks.push(block(0.0125, 0.0007, 0.0036, '#8A6A48', [0.0095, 0.0052, 0.0158], [0, -0.5, 0]), block(0.0125, 0.0038, 0.0006, '#8A6A48', [0.0086, 0.0083, 0.0142], [0, -0.5, 0]), ...[-1, 1].map((s) => block(0.0007, 0.0046, 0.0032, '#5A4430', [0.0095 + s * 0.0048, 0.0026, 0.0158 + s * 0.0026], [0, -0.5, 0])));
      f.put(join(trunks), paintable, [0, 0, 0], [0, 0, 0], g);
      const crown = f.put(join(leaves), f.finish({ tinted: true, rough: 0.6, soft: 0.8, coat: 0.2, worn: 0 }), [0, 0, 0], [0, 0, 0], g);
      f.put(join(fruit), f.finish({ tinted: true, rough: 0.2, coat: 1, worn: 0, glow: '#C88AE8', bright: 0.7 }), [0, 0, 0], [0, 0, 0], g);
      const flies = f.motes({ count: 26, color: '#FFF0A0', size: 0.0011, spread: 0.02 });
      flies.position.y = 0.003;
      g.add(flies);
      const dusk = f.halo('#FF9A5A', 0.06);
      dusk.position.set(0.008, 0.012, -0.018);
      g.add(dusk);
      g.userData.stir = (t, on) => { flies.set({ bright: on * 1.1, rise: 0.024 }); dusk.set(on * 0.22, 0.06); crown.position.set(Math.sin(t * 0.9) * 0.0003, 0, Math.sin(t * 1.3) * 0.0003); };
      return g;
    };
    // Where the smaller box stands in each room.
    const STANDS = [[-0.0045, 0.0014 + T, 0.0075], [-0.0178, 0.005 + T, 0.0188], [0.0045, 0.0026 + T, 0.0035]];
    const SMALL = 0.115;
    const outer = boxOf(f.body), inner = boxOf(f.body);
    const rooms = [study, bath, orchard].map((make) => make(f.body));
    rooms.forEach((g) => { g.visible = false; });
    f.part('box', outer.box);
    f.part('inner', inner.box, 0.004);
    const glowing = f.halo('#FFD48A', 0.02);
    f.body.add(glowing);
    f.own = { boxes: [outer, inner], rooms, STANDS, SMALL, glowing, open: 0 };
    inner.box.visible = false;
    inner.box.scale.setScalar(SMALL);
    f.own.show = (v) => { f.own.open = v; outer.set(v); };
    f.state.deep = -1;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    const [outer, inner] = o.boxes;
    if (state.deep < 0) {
      state.busy = true;
      state.deep = 0;
      const room = o.rooms[0];
      room.visible = true;
      room.scale.setScalar(0.96);
      f.say('open');
      f.run('press', 0.2, (p) => { outer.catchAt.position.z = 0.0032 - 0.0016 * Math.sin(p * Math.PI); });
      f.run('open', 1.25, (p) => { o.show(p); room.scale.set(0.96, lerp(0.7, 1, p), 0.96).multiplyScalar(lerp(0.96, 1.16, smooth(clamp(p * 1.6 - 0.6)))); }, { then: () => { inner.box.visible = true; inner.set(0); f.run('pop', 0.5, (p) => { inner.box.scale.setScalar(o.SMALL * p); }); state.busy = false; f.say('kettle'); } });
      state.says = SAYS[0];
      return;
    }
    if (part === 'box') { f.own.fold(); return; }
    // Into the smaller one: it grows to be the box, and what it stood in goes down into nothing under it.
    state.busy = true;
    const was = o.rooms[state.deep % 3], next = o.rooms[(state.deep + 1) % 3];
    const from = new THREE.Vector3(...o.STANDS[state.deep % 3]).multiplyScalar(1.16);
    state.deep += 1;
    f.say('deeper', state.deep);
    f.run('deeper', 1.7, (p) => {
      const grow = smooth(clamp(p / 0.62)), fall = smooth(clamp((p - 0.56) / 0.44));
      const big = o.SMALL ** (1 - grow);
      inner.box.scale.setScalar(big);
      inner.box.position.copy(from).multiplyScalar(1 - grow);
      inner.box.position.y += Math.sin(grow * Math.PI) * 0.03;
      const gone = smooth(clamp(p / 0.5));
      outer.box.scale.setScalar(Math.max(0.001, 1 - gone));
      was.scale.setScalar(Math.max(0.001, 1.16 * (1 - gone)));
      outer.box.position.y = was.position.y = -0.02 * gone;
      if (gone >= 1) { was.visible = false; outer.box.visible = false; }
      inner.set(fall);
      next.visible = p > 0.56;
      next.position.y = 0.0026;
      next.scale.setScalar(lerp(0.96, 1.16, fall));
    }, { ease: (p) => p, then: () => {
      // The boxes change places, and there is a small one again.
      was.position.y = 0.0026;
      outer.box.visible = true;
      outer.box.scale.setScalar(1);
      outer.box.position.set(0, 0, 0);
      outer.set(1);
      inner.set(0);
      f.run('pop', 0.5, (p) => { inner.box.scale.setScalar(Math.max(0.001, o.SMALL * p)); inner.box.position.set(...o.STANDS[state.deep % 3]).multiplyScalar(1.16); });
      state.busy = false;
      f.say(['kettle', 'water', 'bird'][state.deep % 3]);
    } });
    state.says = state.deep % 3 === 0 && state.deep ? SAYS[3] : SAYS[state.deep % 3];
  },
  every(f) {
    const { own: o, state } = f;
    o.fold ??= () => {
      state.busy = true;
      f.say('shut');
      const [outer, inner] = o.boxes;
      inner.box.visible = false;
      const room = o.rooms[Math.max(0, state.deep) % 3];
      f.run('open', 0.7, (p) => { o.show(1 - p); room.scale.setScalar(lerp(1.16, 0.96, clamp(p * 2))); room.scale.y *= lerp(1, 0.8, p); }, { then: () => { room.visible = false; state.busy = false; } });
      state.deep = -1;
      state.says = undefined;
    };
    o.rooms.forEach((g) => { if (g.visible) g.userData.stir(f.t, Math.min(1, o.open * 1.2) * clamp(g.scale.x * 1.6 - 0.85)); });
    const [, inner] = o.boxes;
    if (inner.box.visible && !state.busy) {
      const at = o.STANDS[Math.max(0, state.deep) % 3];
      inner.box.position.set(...at).multiplyScalar(1.16);
      o.glowing.position.copy(inner.box.position).add(o.up ??= new THREE.Vector3(0, 0.004, 0));
      o.glowing.set(0.22 + 0.16 * Math.sin(f.t * 3), 0.02);
    } else o.glowing.set(0);
  },
  left(f) { if (f.state.deep >= 0) { for (const name of ['open', 'deeper', 'pop']) f.stop(name); f.own.fold(); } },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.16, y - s * 0.06, s * 0.3, s * 0.28);
    h.curve([[x - s * 0.16, y - s * 0.06], [x - s * 0.04, y - s * 0.16], [x + s * 0.26, y - s * 0.16], [x + s * 0.14, y - s * 0.06]]);
    h.curve([[x + s * 0.26, y - s * 0.16], [x + s * 0.26, y + s * 0.12], [x + s * 0.14, y + s * 0.22]]);
    h.box(x - s * 0.08, y + s * 0.03, s * 0.13, s * 0.12, 1.1);
    h.box(x - s * 0.045, y + s * 0.07, s * 0.055, s * 0.05, 0.9);
    h.curve([[x - s * 0.16, y - s * 0.06], [x - s * 0.36, y - s * 0.02], [x - s * 0.36, y + s * 0.26], [x - s * 0.16, y + s * 0.22]]);
  },
};
