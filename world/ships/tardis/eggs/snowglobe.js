// A snow globe of a town under fog, in a turned walnut foot. Shaken, it snows; shaken again the lamps
// come on and fish swim down out of the sky among the chimneys; a third time the shark comes for its
// supper, and is sung to. After dark the windows are lit already, and it snows of its own accord over
// Christmas.
import { THREE, mat, metals, stuffs, glass, lathe, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, hash, mix, ease, bump, clamp, crew, block, TAU, lit, gallifreyan } from './craft.js';

const R = 0.042;                                    // the globe
const UP = 0.0588;                                  // its middle over the table

// A fish of the fog: a body drawn out from its nose to its tail, fins cut thin.
function fish(material, long, deep, shark = false) {
  const g = new THREE.Group();
  const rings = 14;
  const wide = (u) => Math.sin(Math.PI * clamp(u * 0.96 + 0.04) ** 0.72) ** 0.9;
  const body = new THREE.LatheGeometry(Array.from({ length: rings + 1 }, (_, k) => new THREE.Vector2(Math.max(0.0001, wide(k / rings) * deep), (0.5 - k / rings) * long)), 12);
  body.rotateX(Math.PI / 2).scale(0.55, 1, 1);
  put(g, body, material);
  const fin = (points, at, turn) => { const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * long, y * long))); put(g, new THREE.ShapeGeometry(s, 4), material, at, turn); };
  const tail = group(g, [0, 0, -long * 0.47]);
  const s = new THREE.Shape([[0, 0], [-0.17, 0.2], [-0.1, 0], [-0.14, shark ? -0.12 : -0.18]].map(([x, y]) => new THREE.Vector2(x * long, y * long)));
  put(tail, new THREE.ShapeGeometry(s), material, [0, 0, 0], [0, -Math.PI / 2, 0]);
  fin(shark ? [[0.1, 0], [-0.08, 0.17], [-0.06, 0]] : [[0.12, 0], [-0.05, 0.1], [-0.16, 0]], [0, deep * 0.85, 0], [0, -Math.PI / 2, 0]);
  for (const k of [-1, 1]) fin([[0, 0], [-0.17, -0.05], [-0.08, 0.04]], [k * deep * 0.45, -deep * 0.2, long * 0.12], [k * 0.5, -Math.PI / 2 + k * 0.9, 0]);
  return { g, tail };
}

export default {
  id: 'snowglobe',
  area: 'library',
  place: 'on the reading table, by the lamp at its far end',
  line: 'A snow globe. Mind the fish',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const wood = stuffs.walnut();
    shade(g, 0.044, 0.044, 0.75);
    const body = group(g);
    put(body, lathe([[0, 0], [0.041, 0, 1], [0.043, 0.002], [0.043, 0.006], [0.0405, 0.0085, 1], [0.038, 0.0095], [0.036, 0.014], [0.0345, 0.021], [0.0355, 0.025, 1], [0.037, 0.0262], [0.0368, 0.0295], [0.0335, 0.0312, 1], [0, 0.0312]], 48), wood);
    put(body, new THREE.TorusGeometry(0.0335, 0.0016, 10, 56).rotateX(Math.PI / 2), metals.brass(), [0, 0.0322, 0]);
    // The brass plate on its foot.
    const plate = canvasTex(256, 64, (pen, w, h) => { pen.fillStyle = '#C79A4E'; pen.fillRect(0, 0, w, h); pen.strokeStyle = '#4A3010'; pen.lineWidth = 3; pen.strokeRect(6, 6, w - 12, h - 12); pen.fillStyle = '#3A240C'; pen.font = 'italic 600 27px Georgia, serif'; pen.textAlign = 'center'; pen.fillText('half way out of the dark', w / 2, h * 0.62, w - 30); });
    const face = new THREE.CylinderGeometry(0.0368, 0.0382, 0.0085, 20, 1, true, -0.42, 0.84);
    put(body, face, mat('#FFFFFF', { map: plate, rough: 0.3, metal: 0.7 }), [0, 0.0172, 0]);
    // The ground, the town and its church, each roof laid with snow.
    const town = group(body, [0, UP, 0]);
    const floor = -0.021;
    const flat = Math.sqrt(R * R - floor * floor) * 0.965;
    const snowy = mat('#DCE6F0', { rough: 0.85, shine: 0.9 });
    put(town, new THREE.SphereGeometry(flat, 40, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.17, 1), snowy, [0, floor - 0.002, 0]);
    put(town, new THREE.CircleGeometry(flat, 40).rotateX(Math.PI / 2), wood, [0, floor - 0.002, 0]);
    const bricks = ['#7A4A38', '#5E4A44', '#8A6848', '#4E4650', '#6E5038'].map((c) => mat(c, { rough: 0.85 }));
    const pile = crew(town);
    const glazed = lit('#FFC46A', 1.15);
    const windows = [];
    const roof = (w, h, d) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, h]].map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.0004, bevelThickness: 0.0004, bevelSegments: 1 }).translate(0, 0, -d / 2); };
    const ground = (x, z) => floor - 0.002 + 0.17 * Math.sqrt(Math.max(0, flat * flat - x * x - z * z));
    [[-0.017, -0.008, 0.0095, 0.012, 0.35], [-0.006, -0.016, 0.0085, 0.0155, 0.1], [0.008, -0.0155, 0.009, 0.011, -0.2], [0.019, -0.006, 0.0085, 0.013, -0.5], [-0.0215, 0.005, 0.0075, 0.009, 0.8], [0.0205, 0.0065, 0.008, 0.0095, -0.9], [-0.0125, 0.0155, 0.0072, 0.0078, 1.3]].forEach(([x, z, w, h, turn], k) => {
      const y = ground(x, z) - 0.001;
      const d = w * (0.95 + 0.3 * hash(k));
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const local = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c];
      pile.put(bricks[k % 5], block(w, h, d, 0.0004), local(0, h / 2, 0), [0, turn, 0]);
      pile.put(snowy, roof(w * 1.14, w * 0.62, d * 1.12), local(0, h - 0.0002, 0), [0, turn, 0]);
      pile.put(bricks[(k + 1) % 5], block(w * 0.17, w * 0.62, w * 0.17, 0.0002), local(w * 0.27, h + w * 0.42, d * 0.18), [0, turn, 0]);
      for (let row = 0; row < Math.round(h / 0.0046); row += 1) for (const col of [-1, 1]) if (hash(k * 7 + row * 3 + col) > 0.22) {
        windows.push(new THREE.PlaneGeometry(w * 0.2, 0.0021).applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(...local(col * w * 0.24, 0.003 + row * 0.0043, d / 2 + 0.0002))));
      }
    });
    // The church.
    const cy = ground(0.001, -0.003);
    pile.put(bricks[1], block(0.008, 0.019, 0.008, 0.0004), [0.001, cy + 0.009, -0.003]);
    pile.put(snowy, new THREE.ConeGeometry(0.0062, 0.0165, 4).rotateY(Math.PI / 4), [0.001, cy + 0.0265, -0.003]);
    pile.put(metals.gold(), new THREE.SphereGeometry(0.0009, 10, 8), [0.001, cy + 0.0353, -0.003]);
    windows.push(new THREE.CircleGeometry(0.0017, 16).translate(0.001, cy + 0.0145, 0.0013));
    // Two lamp posts in the square.
    const iron = metals.iron();
    const lamps = [[-0.0055, 0.0125], [0.0085, 0.0085]].map(([x, z]) => {
      const y = ground(x, z) - 0.0005;
      pile.put(iron, new THREE.CylinderGeometry(0.00028, 0.0005, 0.0088, 8), [x, y + 0.0044, z]);
      pile.put(iron, new THREE.ConeGeometry(0.0012, 0.0009, 6), [x, y + 0.0107, z]);
      windows.push(new THREE.SphereGeometry(0.0009, 10, 8).translate(x, y + 0.0096, z));
      return halo(town, '#FFC46A', 0.016, [x, y + 0.0096, z], 0);
    });
    pile.done();
    const panes = put(town, windows.reduce((all, piece) => { const flatGeo = piece.index ? piece.toNonIndexed() : piece; if (!all) return flatGeo; const o = new THREE.BufferGeometry(); for (const [n, s] of [['position', 3], ['normal', 3], ['uv', 2]]) o.setAttribute(n, new THREE.BufferAttribute(new Float32Array([...all.attributes[n].array, ...flatGeo.attributes[n].array]), s)); return o; }, null), glazed);
    const warm = halo(town, '#FF9C40', 0.075, [0, floor + 0.012, 0], 0);
    // The fish: a shoal of small ones, and the shark.
    const scale = mat('#5E93B8', { rough: 0.28, metal: 0.55, side: THREE.DoubleSide, glow: '#16344A', power: 0.5 });
    const shoal = Array.from({ length: 6 }, (_, k) => { const f = fish(scale, 0.0062 + 0.002 * hash(k), 0.0013); town.add(f.g); f.g.visible = false; return f; });
    const shark = fish(mat('#7C8890', { rough: 0.4, metal: 0.25, side: THREE.DoubleSide }), 0.023, 0.0034, true);
    shark.g.visible = false;
    town.add(shark.g);
    // The snow.
    const N = 190;
    const flakes = motes(town, N, '#EAF4FF', { additive: false });
    const drift = Array.from({ length: N }, (_, k) => ({ a: hash(k) * TAU, r: Math.sqrt(hash(k * 3)) * R * 0.86, y: 0, fall: 0.006 + 0.008 * hash(k * 5), sway: hash(k * 7) * TAU, up: 0 }));
    const ball = put(body, new THREE.SphereGeometry(R, 56, 36, 0, TAU, 0, Math.PI * 0.72), glass('#F2F8FC', { body: 0.03, edge: 0.6, shine: 1.35 }), [0, UP, 0]);
    ball.renderOrder = 3;
    const state = { count: 0, stir: 0, swirl: 0, light: 0, want: 0, swim: 0, wantSwim: 0, hunt: -1 };
    const tip = spring(0, 16, 0.16);
    const roll = spring(0, 13, 0.18);
    const shake = () => {
      play.go(0.75, (p) => { body.position.y = 0.055 * bump(p) ** 0.6; body.rotation.z = Math.sin(p * Math.PI * 5) * 0.42 * bump(p); body.rotation.x = Math.sin(p * Math.PI * 4) * 0.2 * bump(p); if (p === 1) { tip.push(1.3); sounds.struck(210, { of: 'wood', level: 0.12, len: 1 }); } });
      for (let k = 0; k < 5; k += 1) sounds.air(1400, { at: k * 0.14, to: 900, len: 0.13, level: 0.035, q: 0.7 });
      play.at(0.3, () => { state.stir = 1; state.swirl = 5; });
    };
    return {
      group: g,
      line: () => (state.count % 3 === 2 ? 'It is only hungry. Shake again' : 'A snow globe. Mind the fish'),
      click(part, ctx) {
        if (play.busy) return;
        state.count += 1;
        shake();
        const n = (state.count - 1) % 3;
        if (n === 0) { sounds.tune([0, 7, 12, 11, 7, 4, 2, 0], 0.3, 1046, { at: 0.9, level: 0.035 }); state.want = 0.55; }
        if (n === 1) { state.want = 1; state.wantSwim = 1; sounds.tune([12, 11, 7, 4, 5, 7, 2, 0], 0.26, 1046, { at: 0.9, level: 0.035 }); }
        if (n === 2) {
          state.wantSwim = 1;
          play.go(9, (p) => { state.hunt = p < 1 ? p : -1; if (p === 1) state.wantSwim = 0; }, 0.8);
          sounds.tone(62, { at: 1.0, to: 74, len: 1.6, level: 0.09, wave: 'triangle' });
          // Sung to: a slow air, and it turns over like a dog.
          [0, 3, 7, 12, 10, 7, 8, 7].forEach((s, k) => sounds.tone(523 * 2 ** (s / 12), { at: 3.2 + k * 0.52, len: 0.85, level: 0.035, attack: 0.12, vib: [5, 4] }));
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        if (!play.busy || state.hunt >= 0) { body.rotation.z = tip.tick(dt) * 0.2; body.rotation.x = roll.tick(dt) * 0.1; }
        const dark = ctx.hour >= 17.5 || ctx.hour < 7;
        const day = new Date();
        const christmas = day.getMonth() === 11 && day.getDate() >= 24 && day.getDate() <= 26;
        state.light += (Math.max(state.want, dark ? 0.8 : 0.12) - state.light) * (1 - Math.exp(-dt * 2));
        const flick = 0.94 + 0.06 * Math.sin(t * 9) * Math.sin(t * 5.3);
        glazed.color.set('#FFC46A').multiplyScalar(0.1 + 1.1 * state.light * flick);
        warm.material.opacity = 0.3 * state.light;
        for (const l of lamps) l.material.opacity = state.light * flick * 0.9;
        // Snow rises where it is shaken, whirls, and settles; over Christmas it never quite stops.
        state.stir *= Math.exp(-dt * 0.9);
        state.swirl *= Math.exp(-dt * 0.55);
        for (let k = 0; k < N; k += 1) {
          const f = drift[k];
          const top = Math.sqrt(Math.max(0, R * R * 0.86 - f.r * f.r));
          const low = ground(Math.sin(f.a) * f.r, Math.cos(f.a) * f.r) + 0.0004;
          if (state.stir > 0.5 && f.up <= 0) f.up = 0.09 * hash(k * 11 + state.count);
          if (christmas && f.y <= 0 && hash(k + Math.floor(t * 0.4)) > 0.985) f.y = top - low;
          f.up *= Math.exp(-dt * 2.2);
          f.y = clamp(f.y + (f.up - f.fall) * dt, 0, Math.max(0, top - low));
          f.a += dt * state.swirl * (0.3 + 0.7 * hash(k * 13)) * (f.y > 0 ? 1 : 0);
          if (f.y <= 0.0002 && f.up < 0.004) f.up = 0;
          const sway = f.y > 0 ? Math.sin(t * 1.7 + f.sway) * 0.0007 : 0;
          flakes.set(k, Math.sin(f.a) * f.r + sway, low + f.y, Math.cos(f.a) * f.r, 0.0014 + 0.0009 * hash(k * 17), f.y > 0.0004 ? 0.95 : 0);
        }
        flakes.done();
        // The shoal goes round among the roofs, each fish a little behind the last.
        state.swim += (state.wantSwim - state.swim) * (1 - Math.exp(-dt * 1.4));
        const scared = state.hunt >= 0 && state.hunt < 0.4 ? 2.6 : 1;
        shoal.forEach(({ g: f, tail }, k) => {
          f.visible = state.swim > 0.02;
          const a = t * 0.55 + k * 0.32 + (k % 2) * 0.12 + (scared > 1 ? 0.6 : 0);
          const r = 0.0165 + 0.007 * Math.sin(t * 0.4 + k);
          f.position.set(Math.sin(a) * r, mix(0.05, 0.011 + 0.006 * Math.sin(t * 0.7 + k * 1.9), state.swim), Math.cos(a) * r);
          f.rotation.set(0, a + Math.PI / 2 + Math.sin(t * 7 * scared + k) * 0.12, Math.sin(t + k) * 0.2);
          f.scale.setScalar(clamp(state.swim * 1.4));
          tail.rotation.y = Math.sin(t * 11 * scared + k * 2) * 0.55;
        });
        const h = state.hunt;
        shark.g.visible = h >= 0;
        if (h >= 0) {
          const [into, off] = [ease(clamp(h / 0.14)), ease(clamp((h - 0.88) / 0.12))];
          const a = -0.4 + h * 7.2;
          const calm = ease(clamp((h - 0.3) / 0.15));
          shark.g.position.set(Math.sin(a) * 0.0195, 0.0085 + 0.003 * Math.sin(t * 1.3) + 0.03 * (1 - into) + 0.03 * off, Math.cos(a) * 0.0195);
          const over = ease(clamp((h - 0.5) / 0.1)) * (1 - ease(clamp((h - 0.74) / 0.1)));
          shark.g.rotation.set(0, a + Math.PI / 2 + Math.sin(t * mix(6, 2.4, calm)) * 0.14, over * Math.PI);
          shark.g.scale.setScalar(Math.max(0.001, into * (1 - off)));
          shark.tail.rotation.y = Math.sin(t * mix(9, 3.4, calm)) * 0.5;
        }
      },
    };
  },
};
