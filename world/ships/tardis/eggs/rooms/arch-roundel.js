// One spare roundel, taken off a wall and leant by the door of the reconfiguration room, still warm. It lights when
// it is patted, brighter each time; at the third it swings open like a cupboard, because it always was one. There is
// a biscuit on a doily inside. The biscuit can be had. There is always another, and nobody knows who bakes.
import { THREE, TAU, hash, clamp, lerp, brass, iron, copper, group, words, round, rope, turned, folded, join, screw, heightTex, canvasTex, own, SERIF, cloth, enamel } from './bits.js';

const R = 0.082;                                      // the hexagon, to its corners

export default {
  id: 'arch-roundel',
  name: 'A spare roundel, and what is kept in it',
  room: 'reconfiguration',
  place: { at: [-2.35, 0.5, 0.565], lean: { toward: Math.PI, long: 0.142 }, turn: Math.PI },
  shadow: false,
  line: (f) => f.state.says ?? 'A spare roundel. It is warm',
  hold: { face: [0.06, 0.12, 0], size: 0.165 },
  parts: { lens: (f) => (f.state.open ? 'Its door' : ['Pat it', 'It likes that. Again', 'There is a catch somewhere'][f.state.lit] ?? 'It opens'), biscuit: (f) => (['A jammy biscuit. Nobody is looking', 'Half a jammy biscuit', 'Crumbs'][f.state.bites] ?? 'Crumbs') },
  sound: {
    pat: (s, n) => { s.thud({ loud: 0.4, pitch: 190 + n * 30 }); s.tone({ pitch: [147, 196, 247][n], for: 2, loud: 0.34, rise: 0.25 }); s.tone({ pitch: [147, 196, 247][n] * 2.01, for: 1.6, loud: 0.14, rise: 0.3 }); s.ring([1175, 1568, 1976][n], { at: 0.1, for: 1.2, loud: 0.09 }); },
    open: (s) => { s.tick({ loud: 0.5, pitch: 1900 }); s.noise({ band: 420, to: 640, q: 6, for: 0.5, loud: 0.2, at: 0.08, rise: 0.1 }); s.ring(988, { at: 0.5, for: 1.3, loud: 0.12 }); },
    shut: (s) => { s.noise({ band: 640, to: 420, q: 6, for: 0.3, loud: 0.16 }); s.thud({ at: 0.3, loud: 0.45, pitch: 210 }); s.tick({ at: 0.33, loud: 0.4, pitch: 1500 }); },
    bite: (s) => { for (let k = 0; k < 5; k += 1) s.noise({ band: 1500 + 1700 * hash(k * 3), q: 1.2, at: k * 0.012, for: 0.05, loud: 0.5 }); for (let k = 0; k < 4; k += 1) s.noise({ band: 900 + 500 * hash(k), q: 1.4, at: 0.28 + k * 0.17, for: 0.07, loud: 0.22 }); },
    bake: (s) => { s.ring(1760, { for: 1.1, loud: 0.28 }); s.noise({ band: 1800, q: 1, for: 0.3, at: 0.05, loud: 0.08 }); },
  },
  make(f) {
    const metal = brass(f, { rough: 0.3, worn: 0.6 }), dark = iron(f, { ink: '#4A3C30', rough: 0.42, metal: 0.7 });
    const g = group(f, [0, R * Math.cos(Math.PI / 6), 0.0]);
    // The hexagon standing on a flat, its rim rolled, thirty fins between it and the round.
    const hex = (r) => Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
    const plate = new THREE.Shape(hex(R - 0.003));
    plate.holes.push(new THREE.Path().absarc(0, 0, R * 0.6, 0, TAU, true));
    f.put(new THREE.ExtrudeGeometry(plate, { depth: 0.0075, bevelEnabled: true, bevelSize: 0.0026, bevelThickness: 0.0026, bevelSegments: 4, curveSegments: 40 }), dark, [0, 0, -0.0045], [0, 0, 0], g);
    const fins = [];
    for (let k = 0; k < 48; k += 1) { const a = ((k + 0.5) / 48) * TAU, off = ((a % (TAU / 6)) + TAU / 6) % (TAU / 6), edge = (R * Math.cos(Math.PI / 6)) / Math.cos(off - Math.PI / 6) - 0.0065, from = R * 0.625, l = edge - from; fins.push([new THREE.BoxGeometry(l, 0.0014, 0.0042), [Math.cos(a) * (from + l / 2), Math.sin(a) * (from + l / 2), 0.0066], [0, 0, a]]); }
    f.put(join(fins), iron(f, { ink: '#8A6E4A', worn: 0.55, rough: 0.4 }), [0, 0, 0], [0, 0, 0], g);
    f.put(join([[turned([[R * 0.6, 0.002], [R * 0.625, 0.0046], [R * 0.6, 0.0066], [R * 0.565, 0.0062], [R * 0.555, 0.003], [R * 0.555, -0.004]], { sides: 64 }), [0, 0, 0.0034], [Math.PI / 2, 0, 0]], ...hex(R * 0.915).map(({ x, y }, k) => [screw(0.0026, k), [x, y, 0.0056], [Math.PI / 2, 0, 0]])]), Object.assign(metal), [0, 0, 0], [0, 0, 0], g);
    // Behind: a round cupboard, papered, with a doily and a small lamp of its own.
    const paper = canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#D8C08A'; pen.fillRect(0, 0, w, w); for (let k = 0; k < 64; k += 1) { const [x, y] = [((k % 8) + 0.5) * 32, (Math.floor(k / 8) + 0.5) * 32]; pen.fillStyle = k % 2 ? '#A8482A' : '#4A6A4A'; for (let q = 0; q < 5; q += 1) { pen.beginPath(); pen.arc(x + Math.cos((q * TAU) / 5) * 6, y + Math.sin((q * TAU) / 5) * 6, 4.5, 0, TAU); pen.fill(); } pen.fillStyle = '#F2E2B0'; pen.beginPath(); pen.arc(x, y, 3.6, 0, TAU); pen.fill(); } });
    const r = R * 0.555;
    f.put(turned([[r, 0.0005], [r, -0.0235], [0, -0.0235]], { sides: 46 }), f.finish({ map: paper, rough: 0.8, worn: 0.3, side: THREE.DoubleSide }), [0, 0, 0.0034], [Math.PI / 2, 0, 0], g);
    f.put(turned([[R * 0.575, 0.003], [R * 0.575, -0.026], [0, -0.026]], { sides: 46 }), dark, [0, 0, 0.0034], [Math.PI / 2, 0, 0], g).material.side = THREE.DoubleSide;
    const doily = cloth(f, '#FFFFFF', { cut: true, map: canvasTex(384, 384, (pen, w) => { pen.clearRect(0, 0, w, w); const c = w / 2; pen.fillStyle = '#F6F0E2'; pen.beginPath(); for (let k = 0; k <= 180; k += 1) { const a = (k / 180) * TAU; const q = c * (0.88 + 0.08 * Math.abs(Math.sin(a * 9))); pen.lineTo(c + Math.cos(a) * q, c + Math.sin(a) * q); } pen.fill(); pen.globalCompositeOperation = 'destination-out'; for (const [n, q, s] of [[18, 0.83, 9], [18, 0.68, 11], [12, 0.5, 13]]) for (let k = 0; k < n; k += 1) { const a = ((k + 0.5) / n) * TAU; pen.beginPath(); pen.ellipse(c + Math.cos(a) * c * q, c + Math.sin(a) * c * q, s, s * 0.6, a, 0, TAU); pen.fill(); } }) });
    const tray = group(f, [0, -r * 0.42, -0.0065], [0.5, 0, 0], g);
    f.put(new THREE.CircleGeometry(0.021, 48), doily, [0, 0.0105, -0.0052], [0, 0, 0], tray);
    // The biscuit: two rounds with a crimped edge, jam in a heart cut out of the upper one; bitten twice.
    const bake = f.finish({ ink: '#D89A54', rough: 0.85, soft: 0.45, worn: 0.5, dirt: '#8A4A1E', height: heightTex(256, 256, (pen, w) => { for (let k = 0; k < 420; k += 1) { pen.fillStyle = k % 2 ? 'rgba(210,210,210,0.35)' : 'rgba(50,50,50,0.35)'; pen.beginPath(); pen.arc(hash(k * 3) * w, hash(k * 7) * w, 1 + 4 * hash(k * 5) ** 2, 0, TAU); pen.fill(); } }), deep: 0.0007 });
    const jam = f.finish({ ink: '#B0141E', rough: 0.08, coat: 1, soft: 0.8, worn: 0, glow: '#5A0408', bright: 0.4 });
    const B = 0.0165;
    const heart = (k) => { const p = new THREE.Path(); p.moveTo(0, -0.0062 * k); p.bezierCurveTo(-0.0085 * k, 0.0005 * k, -0.0062 * k, 0.0072 * k, 0, 0.0032 * k); p.bezierCurveTo(0.0062 * k, 0.0072 * k, 0.0085 * k, 0.0005 * k, 0, -0.0062 * k); return p; };
    const biscuit = (bites) => {
      const inBite = (x, y) => [[0.0145, 0.0095, 0.0105], [0.013, -0.0045, 0.0118]].slice(0, bites).some(([a, b, q]) => Math.hypot(x - a, y - b) < q);
      const outline = [];
      for (let k = 0; k < 104; k += 1) { const a = (k / 104) * TAU; let q = B * (1 + 0.035 * Math.abs(Math.sin(a * 13))); while (q > 0.0006 && inBite(Math.cos(a) * q, Math.sin(a) * q)) q -= 0.0003; outline.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)); }
      const at = new THREE.Group();
      const round_ = (holed) => { const shape = new THREE.Shape(outline); if (holed && !bites) shape.holes.push(heart(0.82)); return new THREE.ExtrudeGeometry(shape, { depth: 0.0022, bevelEnabled: true, bevelSize: 0.0007, bevelThickness: 0.0009, bevelSegments: 2, curveSegments: 10 }); };
      for (const [z, holed] of [[0, false], [0.0056, true]]) { const mesh = new THREE.Mesh(round_(holed), bake); const uv = mesh.geometry.attributes.uv, p = mesh.geometry.attributes.position; for (let i = 0; i < p.count; i += 1) uv.setXY(i, 0.5 + p.getX(i) / 0.04, 0.5 + p.getY(i) / 0.04); mesh.position.z = z; at.add(mesh); }
      const filling = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(outline.map((v) => v.clone().multiplyScalar(0.95))), { depth: 0.0016, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2 }), jam);
      filling.position.z = 0.0034;
      at.add(filling);
      if (!bites) { const lump = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(heart(0.8).getPoints(20)), { depth: 0.0018, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0012, bevelSegments: 4 }), jam); lump.position.z = 0.0064; at.add(lump); }
      else { const lump = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 14, 10).scale(1, 0.9, 0.35), jam); lump.position.set(-0.0035, 0.001, 0.0088); at.add(lump); }
      return at;
    };
    const plate2 = group(f, [0, 0.0115, 0.0008], [0, 0, 0.2], tray);
    const states = [0, 1, 2].map((k) => { const b = biscuit(k); b.visible = !k; plate2.add(b); return b; });
    const crumbs = f.put(join(Array.from({ length: 22 }, (_, k) => [new THREE.IcosahedronGeometry(0.0005 + 0.0011 * hash(k * 3), 0), [(hash(k * 5) - 0.5) * 0.028, (hash(k * 7) - 0.5) * 0.022, 0.0008], [k, k * 2, 0]])), bake, [0, 0, 0], [0, 0, 0], plate2);
    crumbs.visible = false;
    f.part('biscuit', plate2, 0.006);
    // The lens: pressed glass in rings, milky, lit from behind, in a brass hoop that is a door.
    const door = group(f, [-R * 0.575, 0, 0.0095], [0, 0, 0], g);
    const lens = group(f, [R * 0.575, 0, 0], [0, 0, 0], door);
    const lit = { value: 0.16 };
    const profile = [[R * 0.548, 0], [R * 0.53, 0.0022]];
    for (let k = 0; k < 6; k += 1) { const q = 0.5 - k * 0.075; profile.push([R * q, 0.0032 + k * 0.0011], [R * (q - 0.024), 0.0026 + k * 0.0012]); }
    profile.push([R * 0.05, 0.0098], [0, 0.0101]);
    f.put(turned(profile, { sides: 58 }), own(f, `
      float r = length(vOwn.xz) / ${(R * 0.55).toFixed(5)};
      vec3 v = normalize(eyeOwn - vOwn), n = normalize(nOwn);
      float nv = max(0.0, dot(n, v));
      vec3 hot = mix(vec3(1.0, 0.44, 0.1), vec3(1.0, 0.86, 0.56), exp(-r * r * 2.6));
      float swirl = 0.88 + 0.12 * fbm(vOwn.xz * 60.0);
      float rings = 0.62 + 0.38 * smoothstep(0.02, 0.2, abs(fract(r * 6.9) - 0.5));
      vec3 c = rings * hot * uLit * (0.5 + 0.9 * exp(-r * r * 3.4)) * swirl * (0.65 + 0.35 * nv);
      c += vec3(0.34, 0.27, 0.19) * (0.35 + 0.4 * nv) * swirl;
      c += (vec3(1.0, 0.94, 0.82)) * pow(1.0 - nv, 3.0) * 0.5;
      vec3 q = reflect(-v, n);
      c += vec3(1.0, 0.92, 0.78) * 0.55 * smoothstep(0.12, 0.0, abs(q.x + 0.4)) * smoothstep(0.3, 0.0, abs(q.z + 0.45));
      out_.rgb = c;`, { uniforms: { uLit: lit } }), [0, 0, 0], [Math.PI / 2, 0, 0], lens);
    f.put(turned([[R * 0.542, -0.003], [R * 0.575, -0.0028], [R * 0.584, 0.0002], [R * 0.572, 0.0036], [R * 0.548, 0.0042], [R * 0.532, 0.003]], { sides: 64 }), Object.assign(brass(f, { rough: 0.22 }), {}), [0, 0, 0], [Math.PI / 2, 0, 0], lens);
    f.put(turned([[0, -0.0005], [R * 0.55, -0.0005]].reverse(), { sides: 46 }), enamel(f, '#C8B48A', { side: THREE.DoubleSide, map: canvasTex(384, 384, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); pen.translate(w, 0); pen.scale(-1, 1); round(pen, 'IN CASE OF EMERGENCY', w / 2, w / 2, w * 0.38, 28, { color: '#7A2418', at: 0 }); words(pen, 'Biscuits', w / 2, w * 0.5, 54, { style: 'italic 600', color: '#7A2418' }); words(pen, 'one each', w / 2, w * 0.63, 30, { style: 'italic 500', color: '#7A2418' }); }) }), [0, 0, 0], [Math.PI / 2, 0, 0], lens);
    f.put(join([-1, 1].map((s) => [new THREE.CylinderGeometry(0.0019, 0.0019, 0.0085, 18), [-0.0006, s * 0.0085, -0.001]])), metal, [0, 0, 0], [0, 0, 0], door);
    f.part('lens', door);
    const shine = f.halo('#FFA84A', 0.2);
    shine.position.set(0, R * 0.866, 0.02);
    f.body.add(shine);
    const lamp = f.halo('#FFD9A0', 0.05);
    lamp.position.set(0, 0.02, -0.006);
    g.add(lamp);
    f.own = { door, lit, states, crumbs, shine, lamp, plate2, want: 0.16 };
    f.own.show = () => { const b = f.state.bites; states.forEach((s, k) => { s.visible = k === b; }); crumbs.visible = b > 0; };
    Object.assign(f.state, { lit: 0, bites: 0, open: false });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.open && part === 'biscuit') {
      if (state.bites > 2) { state.says = 'Shut it, and give them a minute'; return; }
      state.bites += 1;
      f.say('bite');
      f.run('bite', 0.4, (p) => { o.plate2.position.set(0, 0.0115 + 0.006 * Math.sin(p * Math.PI), 0.0008 + 0.02 * Math.sin(p * Math.PI)); if (p > 0.45) o.show(); });
      state.says = ['', 'Jam. Raspberry. From a wall', 'One more would finish it', 'Gone. Shut the door, there will be another'][state.bites];
      return;
    }
    if (!state.open && state.lit < 2) {
      f.say('pat', state.lit);
      state.lit += 1;
      o.want = [0.16, 0.32, 0.5][state.lit];
      f.run('pat', 0.35, (p) => { o.door.position.z = 0.0095 - 0.0012 * Math.sin(p * Math.PI); });
      state.says = ['', 'It hums. Pat it again', 'It would like to show you something'][state.lit];
      return;
    }
    state.open = !state.open;
    if (state.open) {
      f.say('pat', 2);
      f.after(0.3, () => f.say('open'));
      if (state.bites > 2) { state.bites = 0; o.show(); f.after(1, () => f.say('bake')); }
      f.after(0.3, () => f.spring('door', 1, (v) => { o.door.rotation.y = -1.95 * v; }, { from: 0, stiff: 44, damp: 9 }));
      state.says = state.fed ? 'Another one. Still warm' : 'It was a cupboard all along';
      state.fed = true;
    } else {
      f.say('shut');
      f.spring('door', 0, (v) => { o.door.rotation.y = -1.95 * Math.max(0, v); }, { stiff: 90, damp: 17 });
      state.says = state.bites > 2 ? 'Something is being baked in there' : 'Shut. Nobody would know';
    }
  },
  every(f, dt) {
    const { own: o, state } = f;
    const fly = clamp(f.drive.flight ?? 0);
    const breathe = 1 + 0.06 * Math.sin(f.t * 1.6) + 0.25 * fly * Math.sin(f.t * 5);
    o.lit.value += (o.want * breathe - o.lit.value) * Math.min(1, dt * 5);
    o.shine.set(state.open ? 0.08 : 0.42 * Math.max(0, o.lit.value - 0.14), 0.24);
    o.lamp.set(state.open ? 0.1 : 0, 0.05);
  },
  left(f) { const { state, own: o } = f; if (state.open) { state.open = false; f.say('shut'); f.spring('door', 0, (v) => { o.door.rotation.y = -1.95 * Math.max(0, v); }, { stiff: 90, damp: 17 }); } state.lit = 0; o.want = 0.16; state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.curve(Array.from({ length: 7 }, (_, k) => [x + Math.cos((k / 6) * TAU) * s * 0.38, y + Math.sin((k / 6) * TAU) * s * 0.38]));
    h.loop(x, y, s * 0.23);
    for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; h.line([x + Math.cos(a) * s * 0.24, y + Math.sin(a) * s * 0.24], [x + Math.cos(a) * s * 0.31, y + Math.sin(a) * s * 0.31], 0.9); }
    h.loop(x, y + s * 0.02, s * 0.1);
    h.curve([[x, y + s * 0.07], [x - s * 0.05, y], [x, y - s * 0.01], [x + s * 0.05, y], [x, y + s * 0.07]], 1);
  },
};
