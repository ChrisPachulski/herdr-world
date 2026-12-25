// A pocket compass on the star chart room's desk. It does not care for north. A button in its side brings another word
// into its window, and the needle goes to that: HOME is the console, wherever one stands; TROUBLE is wherever somebody is waiting to be
// answered; TEA is the last mug left about; and YOU is you. In flight it gives up and goes round.
import { THREE, TAU, hash, clamp, lerp, brass, steel, glass, group, words, round, rope, turned, join, heightTex, canvasTex, enamel, SERIF, FACE } from './bits.js';

const R = 0.0275;
const WANTS = [
  { word: 'HOME', says: 'Home. It always knows' },
  { word: 'TROUBLE', says: 'Trouble. It cannot find any, and does not trust that', some: 'Trouble. Somebody is waiting for an answer' },
  { word: 'TEA', says: 'Tea. It is some way off, and going cold' },
  { word: 'YOU', says: 'You. It seems quite sure' },
];

export default {
  id: 'chart-compass',
  name: 'A compass that asks what you want',
  room: 'starcharts',
  place: { at: [9.5, 1.2, 4.72], turn: -1.2 },
  line: (f) => f.state.says ?? 'A pocket compass. It does not do north',
  hold: { face: [Math.PI / 2 - 0.34, 0, 0], size: 0.086, at: [0, 0.007, -0.012] },
  parts: { lid: (f) => (f.state.open ? 'Its lid. Inside: "ask nicely"' : 'Open it'), button: 'Ask it for something else', dial: (f) => WANTS[f.state.want].says },
  sound: {
    lid: (s, open) => { s.tick({ loud: 0.45, pitch: open ? 2400 : 1600 }); s.ring(open ? 1568 : 1047, { at: 0.03, for: 0.8, loud: 0.13 }); },
    ask: (s, n) => { s.tick({ loud: 0.5, pitch: 1900 }); for (let k = 0; k < 7; k += 1) s.tick({ at: 0.08 + k * 0.05, loud: 0.15, pitch: 2700 + 300 * (k % 2) }); s.ring([523, 370, 659, 784][n], { at: 0.45, for: 1.5, loud: 0.2 }); if (n === 1) s.ring(392, { at: 0.62, for: 1.5, loud: 0.17 }); },
    settle: (s) => s.tick({ loud: 0.2, pitch: 3000 }),
    knock: (s) => { s.tick({ loud: 0.35, pitch: 2600 }); s.tick({ at: 0.12, loud: 0.25, pitch: 2400 }); },
    spin: (s) => { s.tone({ wave: 'sawtooth', pitch: 1500, to: 2200, band: 2300, warble: [31, 130], for: 0.9, loud: 0.12 }); s.tone({ pitch: 200, to: 900, for: 1.4, loud: 0.2, rise: 1 }); s.ring(1760, { at: 1.4, for: 1.4, loud: 0.2 }); },
  },
  make(f) {
    const metal = brass(f, { worn: 0.6 }), bright = brass(f, { rough: 0.17, worn: 0.3 });
    const chased = heightTex(512, 512, (pen, w) => { const c = w / 2; pen.strokeStyle = '#1A1A1A'; pen.lineWidth = 5; for (const r of [0.93, 0.86, 0.34]) { pen.beginPath(); pen.arc(c, c, c * r, 0, TAU); pen.stroke(); } for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU, long = k % 2 ? 0.52 : 0.8; for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * long, c - Math.cos(a) * c * long); pen.lineTo(c + Math.sin(a + s * 0.36) * c * 0.2, c - Math.cos(a + s * 0.36) * c * 0.2); pen.stroke(); } } pen.lineWidth = 4; for (let k = 0; k < 60; k += 1) { const a = (k / 60) * TAU; pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * 0.87, c - Math.cos(a) * c * 0.87); pen.lineTo(c + Math.sin(a) * c * 0.92, c - Math.cos(a) * c * 0.92); pen.stroke(); } });
    f.put(turned([[0, 0.0002], [R * 0.7, 0], [R * 0.93, 0.0009], [R, 0.0034], [R, 0.0076], [R * 0.985, 0.0092], [R * 0.93, 0.0096], [R * 0.9, 0.0088], [R * 0.89, 0.0062]], { sides: 88 }), metal);
    // The card: ivory, a rose of eight points, the ring of divisions, a window for the word.
    const card = (word) => (pen, w) => {
      const c = w / 2;
      pen.fillStyle = '#F2EAD2';
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = '#241A10';
      for (let k = 0; k < 120; k += 1) { const a = (k / 120) * TAU, big = k % 15 === 0, mid = k % 5 === 0; pen.lineWidth = big ? 5 : 2; pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * 0.95, c - Math.cos(a) * c * 0.95); pen.lineTo(c + Math.sin(a) * c * (big ? 0.85 : mid ? 0.88 : 0.91), c - Math.cos(a) * c * (big ? 0.85 : mid ? 0.88 : 0.91)); pen.stroke(); }
      for (const r of [0.96, 0.83]) { pen.lineWidth = 2.5; pen.beginPath(); pen.arc(c, c, c * r, 0, TAU); pen.stroke(); }
      for (const [odd, long, color] of [[1, 0.52, '#8A6A3A'], [0, 0.78, '#1E3A78']]) for (let k = odd; k < 8; k += 2) { const a = (k / 8) * TAU; for (const s of [-1, 1]) { pen.fillStyle = s > 0 ? color : '#F2EAD2'; pen.strokeStyle = color; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(c, c); pen.lineTo(c + Math.sin(a) * c * long, c - Math.cos(a) * c * long); pen.lineTo(c + Math.sin(a + s * 0.39) * c * 0.2, c - Math.cos(a + s * 0.39) * c * 0.2); pen.closePath(); pen.fill(); pen.stroke(); } }
      pen.fillStyle = '#17120C';
      pen.fillRect(c - c * 0.36, c * 1.4, c * 0.72, c * 0.23);
      words(pen, word, c, c * 1.52, 62, { font: FACE, style: '800', color: '#F6D88A', spread: 0.08, width: c * 0.64 });
    };
    const cards = WANTS.map(({ word }) => canvasTex(768, 768, card(word)));
    const face = f.finish({ ink: '#9A8C70', map: cards[0], rough: 0.75, worn: 0.25 });
    const dial = f.put(new THREE.CircleGeometry(R * 0.89, 72).rotateX(-Math.PI / 2), face, [0, 0.0062, 0]);
    f.part('dial', dial);
    const needle = group(f, [0, 0.0078, 0]);
    const swing = group(f, [0, 0, 0], [0, 0, 0], needle);
    const half = (s) => { const shape = new THREE.Shape(); shape.moveTo(-0.0019, 0); shape.lineTo(0, s * R * 0.79); shape.lineTo(0.0019, 0); shape.closePath(); return new THREE.ExtrudeGeometry(shape, { depth: 0.0003, bevelEnabled: true, bevelSize: 0.0001, bevelThickness: 0.0001, bevelSegments: 1 }).rotateX(-Math.PI / 2); };
    f.put(half(1), enamel(f, '#C8241C', { rough: 0.2 }), [0, 0, 0], [0, 0, 0], swing);
    f.put(half(-1), steel(f, { ink: '#2C3E66', rough: 0.2 }), [0, 0, 0], [0, 0, 0], swing);
    f.put(turned([[0, 0.0014], [0.0014, 0.0011], [0.0021, 0.0003], [0.0021, -0.0004]], { sides: 26 }), bright, [0, 0, 0], [0, 0, 0], needle);
    f.put(turned([[R * 0.9, 0.0092], [R * 0.6, 0.0108], [R * 0.3, 0.0114], [0, 0.0116]], { sides: 60 }), glass(f, '#FFFFFF', { alpha: 0.03 }));
    // The bow, the button in it, and the lid on its hinge.
    f.put(join([[turned([[0.0042, 0], [0.0036, 0.0012], [0.0031, 0.0022], [0.0034, 0.0044]], { sides: 26 }), [0, 0.0048, -R * 0.98], [-Math.PI / 2, 0, 0]], [new THREE.TorusGeometry(0.0074, 0.0011, 9, 36), [0, 0.0048, -R - 0.0098], [Math.PI / 2, 0, 0]]]), bright);
    const button = group(f, [0, 0.0048, -R - 0.0042]);
    f.put(turned([[0.0025, 0], [0.0027, 0.0006], [0.0024, 0.0022], [0, 0.0027]], { sides: 24 }).rotateX(-Math.PI / 2), enamel(f, '#1E3A78', { rough: 0.15 }), [0, 0, 0], [0, 0, 0], button);
    f.part('button', button, 0.005);
    const lid = group(f, [0, 0.0096, R * 0.99]);
    f.put(turned([[R * 0.985, 0], [R, 0.0006], [R * 0.985, 0.0022], [R * 0.86, 0.0034], [R * 0.5, 0.0042], [0, 0.0045]], { sides: 88 }), brass(f, { height: chased, deep: 0.0006, worn: 0.65 }), [0, 0, -R * 0.99], [0, 0, 0], lid);
    f.put(new THREE.CircleGeometry(R * 0.965, 64).rotateX(Math.PI / 2), brass(f, { rough: 0.16, worn: 0.2, side: THREE.DoubleSide, map: canvasTex(512, 512, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); pen.save(); words(pen, 'ask nicely', w / 2, w * 0.46, 66, { style: 'italic 600', color: '#1E1206' }); words(pen, 'and it will tell you', w / 2, w * 0.6, 38, { style: 'italic 500', color: '#1E1206' }); pen.restore(); }) }), [0, 0.0012, -R * 0.99], [0, 0, 0], lid);
    f.put(join([[new THREE.CylinderGeometry(0.0011, 0.0011, 0.0092, 14), [0, 0, 0], [0, 0, Math.PI / 2]]]), metal, [0, 0, 0], [0, 0, 0], lid);
    f.part('lid', lid, 0.001);
    const glint = f.halo('#FFD890', 0.03);
    glint.position.y = 0.012;
    f.body.add(glint);
    f.own = { lid, face, cards, needle, swing, button, glint, a: 0.6, v: 0, lift: 0, to: new THREE.Vector3(), q: new THREE.Quaternion(), p: new THREE.Vector3() };
    Object.assign(f.state, { open: false, want: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (!state.open || part === 'lid') {
      state.open = !state.open;
      f.say('lid', state.open);
      f.spring('lid', state.open ? 1 : 0, (v) => { o.lid.rotation.x = 2.05 * v; }, { from: state.open ? 0 : 1, stiff: 80, damp: 13 });
      state.says = state.open ? WANTS[state.want].says : undefined;
      if (state.open) o.v += 9;
      return;
    }
    if (part === 'dial') { f.say('knock'); o.v += 5 * (hash(f.t) > 0.5 ? 1 : -1); state.says = 'It thinks it over, and thinks the same'; return; }
    state.want = (state.want + 1) % WANTS.length;
    o.face.uniforms.uMap.value = o.cards[state.want];
    f.say('ask', state.want);
    f.run('button', 0.25, (p) => { o.button.position.z = -R - 0.0042 + 0.0013 * Math.sin(p * Math.PI); });
    o.v += 14;
    const want = WANTS[state.want];
    state.says = want.some && f.waiting ? want.some : want.says;
  },
  sonic(f, part) {
    const { own: o, state } = f;
    if (!state.open || part === 'lid' || part === 'button') { f.spec.work(f, part); return; }
    f.say('spin');
    f.run('spin', 1.5, (p) => { o.v = 34 * Math.sin(p * Math.PI) + 3; }, { then: () => { state.says = 'It has been all the way round, and it still says ' + WANTS[state.want].word.toLowerCase(); } });
    state.says = 'Now it wants everything at once';
  },
  every(f, dt) {
    const { own: o, state } = f;
    const want = WANTS[state.want].word;
    // Where that is, as the case lies or is held.
    o.lift += ((want === 'YOU' && state.open ? 1 : 0) - o.lift) * Math.min(1, dt * 3);
    if (want === 'YOU') o.to.copy(f.eye);
    else {
      let top = f.root;
      const mug = want === 'TEA' ? f.other('sick-mug')?.root : null;
      while (top.parent && top.parent.parent) top = top.parent;
      o.to.set(0, 0, 0);
      if (mug) mug.getWorldPosition(o.to); else top.localToWorld(o.to);
      if (want === 'TROUBLE' && !f.waiting) o.to.set(Math.sin(f.t * 0.7) * 9 + Math.sin(f.t * 1.9) * 5, 0, Math.cos(f.t * 0.53) * 9);
      f.body.getWorldPosition(o.p);
      f.body.getWorldQuaternion(o.q);
      o.to.sub(o.p).applyQuaternion(o.q.invert());
    }
    const goal = Math.atan2(-o.to.x, -o.to.z);
    const fly = clamp((f.drive.flight ?? 0) * 1.4);
    if (fly > 0.4) { o.v += (13 + 5 * Math.sin(f.t * 2.3) - o.v) * Math.min(1, dt * 2); if (f.held && state.open) state.says = 'Everywhere is in every direction, just now'; }
    else { const off = Math.atan2(Math.sin(goal - o.a), Math.cos(goal - o.a)); o.v += (off * 46 - o.v * 3.4) * Math.min(0.05, dt); }
    o.a += o.v * Math.min(0.05, dt);
    o.needle.rotation.y = o.a;
    o.swing.rotation.x = 0.55 * o.lift + 0.02 * Math.sin(f.t * 3);
    o.needle.position.y = 0.0078 + 0.0006 * o.lift;
    o.glint.set(state.open ? 0.25 * o.lift : 0, 0.024);
  },
  left(f) { const { own: o, state } = f; f.stop('spin'); if (state.open) { state.open = false; f.spring('lid', 0, (v) => { o.lid.rotation.x = 2.05 * v; }, { stiff: 90, damp: 18 }); } state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x, y + s * 0.08, s * 0.25);
    h.loop(x, y + s * 0.08, s * 0.21);
    h.loop(x, y - s * 0.25, s * 0.06);
    h.curve([[x - s * 0.035, y + s * 0.08], [x + s * 0.1, y - s * 0.07], [x + s * 0.03, y + s * 0.11], [x - s * 0.035, y + s * 0.08]]);
    h.line([x - s * 0.03, y + s * 0.08], [x - s * 0.1, y + s * 0.21]);
    h.line([x + s * 0.02, y + s * 0.11], [x - s * 0.1, y + s * 0.21]);
    h.curve([[x + s * 0.25, y + s * 0.02], [x + s * 0.38, y - s * 0.12], [x + s * 0.42, y + s * 0.14], [x + s * 0.24, y + s * 0.16]]);
    for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; h.line([x + Math.cos(a) * s * 0.185, y + s * 0.08 + Math.sin(a) * s * 0.185], [x + Math.cos(a) * s * 0.205, y + s * 0.08 + Math.sin(a) * s * 0.205], 1); }
  },
};
