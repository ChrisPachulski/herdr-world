// A pocket orrery on the observatory's desk: a brass case like a watch for a giant, its lid engraved with the rings
// of a sky. Open, a sun stands up on a pin and the worlds rise on their arms and go round. One arm carries an
// empty claw: a world is missing. It has rolled as far as the star chart room. Once that one has been found the
// claw can be touched, the world comes home, and all of them draw up in a line and sing.
import { THREE, TAU, hash, clamp, lerp, brass, silver, steel, group, words, round, rope, turned, weld, gear, screw, foot, knob, heightTex, canvasTex, SERIF, FACE } from './bits.js';
import { script } from '../kit.js';

const R = 0.05;
// Each world: how far out, how big, how high its arm stands, how quickly it goes, and its colours.
const WORLDS = [
  { r: 0.0125, big: 0.0015, y: 0.004, pace: 1.9, tones: ['#8E7E70', '#5A4E46', '#B8A896'] },
  { r: 0.0172, big: 0.0022, y: 0.007, pace: 1.45, tones: ['#E8C88A', '#C89A54', '#F6E6BC'], bands: true },
  { r: 0.0222, big: 0.0025, y: 0.01, pace: 1.12, missing: true, tones: ['#2E6EC8', '#3E8A4A', '#F0F4F6'] },
  { r: 0.0268, big: 0.0019, y: 0.0125, pace: 0.9, tones: ['#C0502A', '#8A3018', '#E8A070'] },
  { r: 0.0325, big: 0.0043, y: 0.0165, pace: 0.55, tones: ['#D8B48A', '#A86E42', '#F2E2C4'], bands: true },
  { r: 0.0394, big: 0.0036, y: 0.0205, pace: 0.4, ring: true, tones: ['#E6CE96', '#BC9A5C', '#F6EACA'], bands: true },
  { r: 0.0447, big: 0.0028, y: 0.0235, pace: 0.28, tones: ['#9AD8DC', '#6EB4C0', '#D2F2F0'], bands: true },
];
const skin = ({ tones, bands }, seed) => canvasTex(128, 64, (pen, w, h) => {
  pen.fillStyle = tones[0];
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < (bands ? 26 : 90); k += 1) {
    pen.globalAlpha = 0.5;
    pen.fillStyle = tones[1 + (k % 2)];
    const y = hash(seed + k * 3.1) * h;
    if (bands) pen.fillRect(0, y, w, 1 + 4 * hash(seed + k));
    else { pen.beginPath(); pen.ellipse(hash(seed + k * 5.3) * w, y, 2 + 9 * hash(seed + k * 7), 1 + 4 * hash(seed + k * 9), hash(k) * 3, 0, TAU); pen.fill(); }
  }
  pen.globalAlpha = 1;
});
const NOTES = [1047, 880, 784, 659, 523, 440, 392];

export default {
  id: 'obs-orrery',
  name: 'A pocket orrery, one world short',
  room: 'observatory',
  place: { at: [9.08, 1.1, 5.75], turn: -1.3 },
  line: (f) => f.state.says ?? 'A pocket orrery. It rattles as if something were loose',
  hold: { face: [0.98, 0, 0], size: 0.175, at: [0, 0.03, -0.022] },
  parts: {
    lid: (f) => (f.state.open ? 'Its lid, and a sky long out of date' : 'The lid'),
    sun: (f) => (f.state.run ? 'Hold the sun, and they stop' : 'The sun. Give it a turn'),
    claw: (f) => (f.state.home ? 'Home. It is still a little damp' : f.has('chart-world') ? 'This is where that marble goes' : 'An empty claw. One of them has rolled off somewhere, to be charted'),
  },
  sound: {
    lid: (s, open) => { s.tick({ loud: 0.4, pitch: open ? 2500 : 1700 }); s.ring(open ? 1319 : 988, { for: 0.9, loud: 0.12, at: 0.04 }); },
    up: (s) => { for (let k = 0; k < 7; k += 1) { s.tick({ at: 0.1 + k * 0.1, loud: 0.16, pitch: 2100 + k * 170 }); s.ring(NOTES[6 - k], { at: 0.12 + k * 0.1, for: 1.2, loud: 0.12 }); } },
    run: (s) => { for (let k = 0; k < 16; k += 1) s.tick({ at: k * 0.12, loud: 0.12, pitch: 2900 + (k % 2) * 500 }); s.noise({ band: 340, q: 2, for: 1.8, loud: 0.12, rise: 0.4 }); },
    stop: (s) => { s.tick({ loud: 0.4, pitch: 1500 }); s.ring(523, { for: 0.8, loud: 0.16 }); },
    empty: (s) => { s.tick({ loud: 0.3, pitch: 1200 }); s.tone({ pitch: 392, to: 370, for: 0.5, loud: 0.2, at: 0.05 }); },
    home: (s) => { s.tick({ loud: 0.5, pitch: 2400 }); s.ring(784, { for: 2, loud: 0.3, at: 0.05 }); NOTES.forEach((n, k) => s.ring(n, { at: 1.5 + k * 0.14, for: 3.6, loud: 0.17 })); s.tone({ pitch: 131, for: 4, at: 1.6, loud: 0.35, rise: 0.8 }); s.tone({ pitch: 196, for: 4, at: 1.9, loud: 0.25, rise: 0.8 }); },
  },
  make(f) {
    const metal = brass(f), bright = brass(f, { rough: 0.16, worn: 0.25 }), dark = steel(f, { ink: '#3E4E66', rough: 0.24 });
    f.put(turned([[0, 0.0016], [R * 0.5, 0.0014], [R * 0.86, 0.0004], [R * 0.9, 0], [R * 0.97, 0.001], [R, 0.0036], [R, 0.0086], [R * 1.015, 0.0094], [R * 1.015, 0.0112], [R * 0.965, 0.0116, true], [R * 0.955, 0.0088]], { sides: 96 }), metal);
    // The floor of it: blue enamel with gilt stars, the hours of a longer day round its edge.
    f.put(turned([[0, 0], [R * 0.957, 0]].reverse(), { sides: 72 }).rotateX(0), f.finish({ rough: 0.16, coat: 1, worn: 0.12, side: THREE.DoubleSide, map: canvasTex(768, 768, (pen, w) => {
      const c = w / 2;
      const sky = pen.createRadialGradient(c, c, 0, c, c, c);
      sky.addColorStop(0, '#2A55A8');
      sky.addColorStop(0.55, '#14306E');
      sky.addColorStop(1, '#0A1840');
      pen.fillStyle = sky;
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = '#E8C46A';
      for (const { r } of WORLDS) { pen.lineWidth = 1.6; pen.beginPath(); pen.arc(c, c, (r / R) * c, 0, TAU); pen.stroke(); }
      pen.lineWidth = 5;
      for (const k of [0.93, 0.985]) { pen.beginPath(); pen.arc(c, c, c * k, 0, TAU); pen.stroke(); }
      for (let k = 0; k < 26; k += 1) { const a = (k / 26) * TAU; pen.lineWidth = k % 2 ? 1.5 : 4; pen.beginPath(); pen.moveTo(c + Math.cos(a) * c * 0.93, c + Math.sin(a) * c * 0.93); pen.lineTo(c + Math.cos(a) * c * 0.985, c + Math.sin(a) * c * 0.985); pen.stroke(); }
      pen.fillStyle = '#F2D88A';
      for (let k = 0; k < 230; k += 1) { const a = hash(k * 3.3) * TAU, q = Math.sqrt(hash(k * 5.1)) * c * 0.92, s = 0.8 + 3.4 * hash(k * 9.7) ** 4; pen.beginPath(); for (let j = 0; j < 8; j += 1) { const b = (j * TAU) / 8; pen.lineTo(c + Math.cos(a) * q + Math.cos(b) * s * (j % 2 ? 0.45 : 1.7), c + Math.sin(a) * q + Math.sin(b) * s * (j % 2 ? 0.45 : 1.7)); } pen.fill(); }
    }) }), [0, 0.0072, 0]);
    f.put(weld([[knob(0.0034, 0.0062), [0, 0.0066, R * 1.01], [Math.PI / 2, 0, 0]], [new THREE.TorusGeometry(0.0068, 0.0011, 10, 36), [0, 0.0066, R + 0.0145], [Math.PI / 2 - 0.2, 0, 0]]]), metal);
    // Under the enamel's edge, seen through three cut windows, its wheels.
    const wheel = f.put(gear(0.0085, 26, 0.0012, 0.2, 5), bright, [0, 0.0078, 0]);
    // The sun, on a pin that telescopes, and the worlds on their arms, each its own pipe round the pin.
    const pin = group(f, [0, 0.0075, 0]);
    f.put(weld([[turned([[0.0021, 0], [0.0021, 0.0165], [0.0014, 0.0168], [0.0014, 0.0245], [0.0024, 0.0252], [0, 0.0262]], { sides: 24 })]]), bright, [0, 0, 0], [0, 0, 0], pin);
    const fire = f.finish({ ink: '#FFC24A', rough: 0.35, worn: 0, glow: '#FF9A1E', bright: 0.7 });
    const spikes = [[new THREE.SphereGeometry(0.0052, 30, 20)]];
    for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU, l = k % 2 ? 0.0026 : 0.0044; spikes.push([new THREE.ConeGeometry(0.0011, l, 8), [Math.sin(a) * (0.0049 + l / 2), 0, Math.cos(a) * (0.0049 + l / 2)], [Math.PI / 2, 0, -a]].map((v, i) => (i === 2 ? [Math.PI / 2, a, 0] : v))); }
    const sun = f.put(weld(spikes.map(([g, at, turn]) => { if (!turn) return [g]; const m = new THREE.Object3D(); m.rotation.order = 'YXZ'; m.rotation.set(turn[0], turn[1], 0); m.position.set(...at); m.updateMatrix(); return [g.applyMatrix4(m.matrix)]; })), fire, [0, 0.0305, 0], [0, 0, 0], pin);
    f.part('sun', pin, 0.003);
    const shine = f.halo('#FFB042', 0.05);
    shine.position.y = 0.0305;
    pin.add(shine);
    const arms = WORLDS.map((world, k) => {
      const { r, big, y } = world;
      const arm = group(f, [0, 0.0078, 0]);
      f.put(weld([[turned([[0.0023 + 0.00022 * (7 - k), 0], [0.0023 + 0.00022 * (7 - k), 0.0014], [0.0021, 0.0014]], { sides: 22 }), [0, y * 0.62, 0]], [rope([[0.0022, y * 0.62 + 0.0007, 0], [r * 0.62, y * 0.62 + 0.0007, 0], [r * 0.93, y * 0.62 + 0.0008, 0], [r, y * 0.62 + 0.003, 0], [r, y + 0.0035 - big, 0]], 0.00048, { segs: 18, sides: 7 })]]), bright, [0, 0, 0], [0, 0, 0], arm);
      const seat = group(f, [r, y + 0.0035, 0], [0, 0, 0], arm);
      const ball = f.put(new THREE.SphereGeometry(big, 26, 18), f.finish({ map: skin(world, k * 11), rough: 0.35, coat: 0.6, worn: 0.1, glow: '#000000' }), [0, 0, 0], [0.3, 0, 0.2], seat);
      if (world.ring) f.put(turned([[big * 1.35, 0.0001, true], [big * 2.15, 0.0001, true], [big * 2.15, -0.0001, true], [big * 1.35, -0.0001]], { sides: 48 }), gold2(f), [0, 0, 0], [0.42, 0, 0.12], seat);
      if (k === 4) f.put(new THREE.SphereGeometry(0.0006, 10, 8), silver(f), [big * 1.7, 0.0008, 0], [0, 0, 0], seat);
      if (world.missing) {
        ball.visible = false;
        f.put(weld([0, 1, 2, 3].map((q) => { const a = (q / 4) * TAU + 0.4; return [rope([[0, -big, 0], [Math.cos(a) * big * 0.7, -big * 0.85, Math.sin(a) * big * 0.7], [Math.cos(a) * big * 1.12, -big * 0.05, Math.sin(a) * big * 1.12], [Math.cos(a) * big * 0.92, big * 0.42, Math.sin(a) * big * 0.92]], 0.00026, { segs: 10, sides: 6 })]; })), bright, [0, 0, 0], [0, 0, 0], seat);
        f.part('claw', seat, 0.004);
      }
      return { arm, seat, ball, turn: k * 2.4 + 0.5, world };
    });
    // The lid: engraved without, a map of a sky within.
    const lid = group(f, [0, 0.0112, -R * 0.99]);
    const cut = heightTex(768, 768, (pen, w) => { pen.strokeStyle = '#101010'; script(pen, w / 2, w / 2, w * 0.36, 23, { ink: '#0A0A0A', weight: 1.5, words: 7 }); pen.lineWidth = 5; for (const k of [0.42, 0.455]) { pen.beginPath(); pen.arc(w / 2, w / 2, w * k, 0, TAU); pen.stroke(); } for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; pen.beginPath(); pen.arc(w / 2 + Math.cos(a) * w * 0.438, w / 2 + Math.sin(a) * w * 0.438, k % 6 ? 3 : 7, 0, TAU); pen.fill(); } });
    f.put(turned([[0, 0.0068], [R * 0.4, 0.0064], [R * 0.78, 0.0046], [R * 0.94, 0.0024], [R * 1.0, 0.0012], [R * 1.012, 0.0004], [R * 1.012, 0]].reverse(), { sides: 96 }), Object.assign(brass(f, { height: cut, deep: 0.0011, worn: 0.55 })), [0, 0, R * 0.99], [0, 0, 0], lid);
    f.put(turned([[0, 0.0058], [R * 0.4, 0.0054], [R * 0.78, 0.0036], [R * 0.96, 0.0009]].reverse(), { sides: 72 }), f.finish({ ink: '#F4ECD8', side: THREE.DoubleSide, rough: 0.5, worn: 0.3, map: canvasTex(640, 640, (pen, w) => { pen.fillStyle = '#EFE2C2'; pen.fillRect(0, 0, w, w); pen.translate(0, w); pen.scale(1, -1); round(pen, 'SEVEN WORLDS, ONE SUN, NO GUARANTEE', w / 2, w / 2, w * 0.41, 25, { color: '#5A2A18', spread: 1.2 }); words(pen, 'Returned to the', w / 2, w * 0.4, 34, { style: 'italic 500', color: '#5A2A18' }); words(pen, 'Medusa Cascade', w / 2, w * 0.48, 46, { style: 'italic 600', color: '#5A2A18' }); words(pen, 'with thanks', w / 2, w * 0.56, 34, { style: 'italic 500', color: '#5A2A18' }); pen.strokeStyle = '#5A2A18'; pen.lineWidth = 3; for (let k = 0; k < 9; k += 1) { const [x, y] = [w * (0.3 + 0.05 * k), w * (0.68 + 0.05 * Math.sin(k * 1.7))]; pen.beginPath(); pen.arc(x, y, 3 + 4 * hash(k), 0, TAU); pen.stroke(); if (k) { pen.beginPath(); pen.moveTo(x - 6, y); pen.lineTo(w * (0.3 + 0.05 * (k - 1)) + 6, w * (0.68 + 0.05 * Math.sin((k - 1) * 1.7))); pen.stroke(); } } }) }), [0, 0, R * 0.99], [0, 0, 0], lid);
    f.put(weld([-1, 0, 1].map((k) => [new THREE.CylinderGeometry(0.0018, 0.0018, 0.0062, 18), [k * 0.0068, 0, 0], [0, 0, Math.PI / 2]])), metal, [0, 0, 0], [0, 0, 0], lid);
    f.part('lid', lid);
    const beam = f.halo('#FFD58A', 0.03);
    f.body.add(beam);
    f.own = { lid, pin, sun, fire, shine, arms, wheel, beam, rise: 0, speed: 0, line: 0 };
    f.own.lift = (v) => { f.own.rise = v; pin.scale.y = lerp(0.12, 1, v); sun.scale.set(lerp(0.55, 1, v), lerp(0.55, 1, v) / lerp(0.12, 1, v), lerp(0.55, 1, v)); arms.forEach(({ arm }, k) => { const q = clamp(v * 2 - k * 0.14); arm.scale.y = lerp(0.1, 1, q); arm.children.forEach((c) => { if (c.isGroup) c.scale.y = 1 / arm.scale.y; }); }); };
    f.own.lift(0);
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'lid' || !state.open) {
      state.open = !state.open;
      f.say('lid', state.open);
      if (state.open) f.say('up');
      const from = o.lid.rotation.x, up = o.rise;
      f.run('lid', 0.7, (p) => { o.lid.rotation.x = lerp(from, state.open ? -1.98 : 0, p); });
      f.run('rise', state.open ? 1.3 : 0.45, (p) => o.lift(lerp(up, state.open ? 1 : 0, p)));
      state.run = state.open;
      if (!state.open) state.line = false;
      state.says = state.open ? (state.home ? 'All seven, and all in order' : 'Six worlds and an empty claw') : undefined;
      return;
    }
    if (part === 'claw' && !state.home) {
      if (!f.has('chart-world')) { f.say('empty'); state.says = 'One is missing. Ask in the star chart room'; return; }
      state.home = true;
      f.say('home');
      const { ball } = o.arms[2];
      ball.visible = true;
      f.run('home', 1.1, (p) => { ball.position.set(0.05 * (1 - p) * Math.cos(p * 6), 0.045 * (1 - p), 0.05 * (1 - p) * Math.sin(p * 6)); ball.scale.setScalar(lerp(1.9, 1, p)); }, { then: () => { state.line = true; f.after(7, () => { state.line = false; }); } });
      state.says = 'Seven worlds in a row. That has not happened for a while';
      return;
    }
    if (part === 'claw') { state.line = true; f.say('home'); f.after(6, () => { state.line = false; }); return; }
    state.run = !state.run;
    f.say(state.run ? 'run' : 'stop');
    state.says = state.run ? 'Round they go' : 'You have stopped the sky. Not for long, please';
    if (!state.run) f.after(5, () => { if (state.open && !state.run) { state.run = true; state.says = 'It has started again without you'; f.say('run'); } });
  },
  every(f, dt) {
    const { own: o, state } = f;
    const want = state.run ? 0.55 + 2.2 * clamp(f.drive.flight ?? 0) + (f.sonic && f.held ? 0.9 : 0) : 0;
    o.speed += (want - o.speed) * Math.min(1, dt * 2.2);
    o.line += ((state.line ? 1 : 0) - o.line) * Math.min(1, dt * 1.6);
    o.arms.forEach((a, k) => {
      a.turn += dt * o.speed * a.world.pace * (1 - o.line * 0.94);
      // Drawn up in a line: each comes round to face the front, the shortest way.
      const off = Math.atan2(Math.sin(-Math.PI / 2 - a.turn), Math.cos(-Math.PI / 2 - a.turn));
      if (state.line) a.turn += off * Math.min(1, dt * (2.4 - k * 0.15));
      a.arm.rotation.y = a.turn;
      a.ball.rotation.y += dt * 0.8;
      a.ball.material.uniforms.uGlow.value.set(a.world.tones[2]).multiplyScalar(0.5 * o.line * (0.7 + 0.3 * Math.sin(f.t * 4 - k)));
    });
    o.wheel.rotation.y -= dt * o.speed * 1.5;
    o.sun.rotation.y += dt * o.speed * 0.6;
    o.fire.uniforms.uGlow.value.set('#FF9A1E').multiplyScalar(o.rise * (0.55 + 0.12 * Math.sin(f.t * 5) + 0.35 * o.line));
    o.shine.set(o.rise * (0.22 + 0.2 * o.line), 0.034 + 0.02 * o.line);
    const pass = (f.t * 0.5) % 1;
    o.beam.position.set(0, 0.028, pass * R);
    o.beam.set(o.line * 0.7 * Math.sin(pass * Math.PI), 0.026);
  },
  left(f) { const { state, own: o } = f; if (state.open) { state.open = state.run = state.line = false; const a = o.lid.rotation.x, b = o.rise; f.run('lid', 0.45, (p) => { o.lid.rotation.x = a * (1 - p); o.lift(b * (1 - p)); }); } state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x, y + s * 0.14, s * 0.36, s * 0.15);
    h.loop(x, y - s * 0.02, s * 0.05);
    for (const [r, a] of [[0.14, 0.6], [0.22, 2.6], [0.31, 4.6]]) { h.loop(x, y + s * 0.02, s * r, s * r * 0.4, 0, 0.9); h.dot(x + Math.cos(a) * s * r, y + s * 0.02 + Math.sin(a) * s * r * 0.4, s * 0.025); }
    h.curve([[x - s * 0.34, y + s * 0.08], [x - s * 0.24, y - s * 0.32], [x + s * 0.24, y - s * 0.32], [x + s * 0.34, y + s * 0.08]]);
  },
};
function gold2(f) { return f.finish({ ink: '#E8D2A0', rough: 0.5, worn: 0.2, side: THREE.DoubleSide, map: canvasTex(128, 128, (pen, w) => { pen.fillStyle = '#F6E8C8'; pen.fillRect(0, 0, w, w); for (let k = 0; k < 12; k += 1) { pen.strokeStyle = k % 3 ? 'rgba(150,110,60,0.6)' : 'rgba(60,40,20,0.8)'; pen.lineWidth = 0.6 + 2 * hash(k); pen.beginPath(); pen.arc(w / 2, w / 2, w * (0.33 + 0.014 * k), 0, TAU); pen.stroke(); } }) }); }
