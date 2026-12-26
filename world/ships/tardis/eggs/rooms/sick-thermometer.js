// A clinical thermometer in its fitted case, on the trolley. Taken out it is shaken down, held, and read;
// it is never satisfied with the reading. In flight it runs high, late at night low. Shown a sonic it goes
// down to fifteen, which for some patients is quite normal.
import { THREE, TAU, hash, clamp, lerp, brass, silver, glass, cloth, group, words, slab, turned, weld, canvasTex, screw, own, SERIF, FACE } from './bits.js';

const LOW = 34, HIGH = 43, L = 0.112;
const along = (degrees) => lerp(-0.026, 0.044, clamp((degrees - LOW) / (HIGH - LOW), -0.12, 1.08));

export default {
  id: 'sick-thermometer',
  name: 'A thermometer of some experience',
  room: 'sickbay',
  place: { at: [-0.97, 1.1, 3.12], turn: 0.35 },
  line: (f) => f.state.says ?? 'A clinical thermometer. Shake before use',
  hold: { face: [Math.PI / 2 - 0.42, 0, 0], size: 0.118 },
  parts: { lid: (f) => (f.state.open ? 'Its case' : 'The catch'), glass: (f) => (f.state.ready ? 'Under the tongue, please' : 'Give it a good shake') },
  sound: {
    lid: (s, open) => { s.tick({ loud: 0.4, pitch: open ? 2400 : 1600 }); s.noise({ band: 800, q: 0.8, for: 0.16, loud: 0.15, at: 0.03 }); if (!open) s.thud({ at: 0.18, loud: 0.3, pitch: 300 }); },
    shake: (s) => { for (let k = 0; k < 4; k += 1) { s.noise({ band: 1200, to: 3000, q: 1.2, for: 0.13, at: k * 0.17, loud: 0.3, rise: 0.05 }); s.ring(3100, { at: k * 0.17 + 0.1, for: 0.12, loud: 0.05 }); } },
    rise: (s) => { s.tone({ pitch: 330, to: 660, for: 1.7, loud: 0.12, rise: 0.4 }); for (let k = 0; k < 9; k += 1) s.tick({ at: 0.2 + k * 0.17, loud: 0.1, pitch: 3400 + k * 90 }); s.ring(1976, { at: 1.9, for: 1.1, loud: 0.3 }); },
    cold: (s) => { s.tone({ wave: 'sawtooth', pitch: 1800, to: 900, band: 2000, warble: [34, 120], for: 0.9, loud: 0.12 }); s.tone({ pitch: 660, to: 165, for: 1.6, loud: 0.16, rise: 0.2 }); s.ring(988, { at: 1.6, for: 2, loud: 0.25 }); s.ring(1319, { at: 1.75, for: 2, loud: 0.2 }); },
    crack: (s) => { s.ring(4200, { for: 0.5, loud: 0.3 }); s.noise({ band: 6000, q: 1, for: 0.08, loud: 0.3 }); },
  },
  make(f) {
    const shell = f.finish({ ink: '#1E2A3A', rough: 0.5, coat: 0.3, worn: 0.7, dirt: '#8A6A44' });
    const velvet = cloth(f, '#4A1626', { soft: 0.9 });
    const metal = brass(f);
    // The lower half: a shagreen tray with a bed cut for the glass.
    f.put(slab(0.142, 0.03, 0.0088, { round: 0.006, edge: 0.0022 }), shell, [0, 0.0044, 0], [-Math.PI / 2, 0, 0]);
    f.put(weld([[slab(0.135, 0.0098, 0.0022, { round: 0.004 }), [0, 0.0092, -0.0082], [-Math.PI / 2, 0, 0]], [slab(0.135, 0.0098, 0.0022, { round: 0.004 }), [0, 0.0092, 0.0082], [-Math.PI / 2, 0, 0]], [slab(0.135, 0.024, 0.001, { round: 0.004 }), [0, 0.0088, 0], [-Math.PI / 2, 0, 0]]]), velvet);
    f.put(slab(0.1428, 0.0306, 0.0013, { round: 0.006, edge: 0.0004 }), metal, [0, 0.0084, 0], [-Math.PI / 2, 0, 0]);
    const hinge = group(f, [0, 0.0094, -0.0152]);
    f.put(slab(0.142, 0.03, 0.0072, { round: 0.006, edge: 0.0022 }), shell, [0, 0.0045, 0.0152], [-Math.PI / 2, 0, 0], hinge);
    f.put(slab(0.134, 0.024, 0.0016, { round: 0.004 }), cloth(f, '#D8C49A', { map: canvasTex(1072, 192, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'Dr. J. Smith', w / 2, h * 0.36, 58, { color: '#6A2A1A', style: 'italic 600' }); words(pen, 'INSTRUMENTS FOR MOST SPECIES', w / 2, h * 0.7, 34, { color: '#6A2A1A', spread: 0.12, width: w * 0.8 }); }), soft: 0.8 }), [0, 0.0002, 0.0152], [Math.PI / 2, 0, 0], hinge);
    f.put(slab(0.03, 0.009, 0.0008, { round: 0.0012 }), brass(f, { map: canvasTex(300, 90, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'J. S.', w / 2, h / 2, 54, { style: 'italic 600' }); }) }), [0, 0.0083, 0.0152], [-Math.PI / 2, 0, 0], hinge);
    f.put(weld([[turned([[0, 0.0026], [0.0022, 0.0024], [0.0026, 0], [0, 0]], { sides: 24 }), [0, 0.0014, 0.0304], [Math.PI / 2, 0, 0]], ...[-0.05, 0.05].map((x) => [new THREE.CylinderGeometry(0.0014, 0.0014, 0.014, 16), [x, 0, -0.0002], [0, 0, Math.PI / 2]])]), metal, [0, 0, 0], [0, 0, 0], hinge);
    f.part('lid', hinge, 0.003);
    // The thermometer: a three-sided glass stem that magnifies its thread, the scale burnt on white behind it, a bulb
    // of quicksilver at one end and a knob of glass at the other.
    const stem = group(f, [0, 0.0108, 0]);
    const scale = canvasTex(1344, 72, (pen, w, h) => {
      pen.fillStyle = '#F6F2E6';
      pen.fillRect(0, 0, w, h);
      const X = (d) => ((along(d) + L / 2) / L) * w;
      pen.fillStyle = '#1A1A1A';
      for (let k = LOW * 5; k <= HIGH * 5; k += 1) { const d = k / 5; pen.fillStyle = Math.abs(d - 37) < 0.01 ? '#C01810' : '#1A1A1A'; pen.fillRect(X(d) - 1, h - (k % 5 ? 15 : 27), k % 5 ? 1.6 : 2.6, k % 5 ? 15 : 27); }
      for (let d = LOW + 1; d <= HIGH; d += 1) words(pen, String(d), X(d), 24, 25, { font: FACE, style: '700', color: d === 37 ? '#C01810' : '#1A1A1A' });
      words(pen, '15', X(LOW) - 62, 24, 20, { font: FACE, style: '700', color: '#1E4E9A' });
      words(pen, 'HALF MINUTE', X(HIGH) + 92, 34, 15, { font: FACE, width: 130 });
    });
    f.put(slab(L, 0.0052, 0.0006, { round: 0.0004, edge: 0.0001 }), f.finish({ map: scale, rough: 0.4, coat: 0.6, worn: 0.15 }), [0, -0.0011, 0], [-Math.PI / 2, 0, 0], stem);
    const quick = { value: 0.4 };
    f.put(new THREE.CylinderGeometry(0.00042, 0.00042, 1, 12).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), silver(f, { rough: 0.1, worn: 0 }), [-0.05, -0.0002, 0], [0, 0, 0], stem);
    const thread = stem.children.at(-1);
    f.put(weld([[new THREE.CylinderGeometry(0.0029, 0.0029, L, 3, 1).rotateZ(-Math.PI / 2).rotateX(Math.PI)], [new THREE.SphereGeometry(0.0027, 18, 12), [L / 2 + 0.0008, 0, 0]]]), glass(f, '#E8F4F0', { alpha: 0.08 }), [0, 0.0006, 0], [0, 0, 0], stem);
    f.put(new THREE.CapsuleGeometry(0.0017, 0.0066, 8, 18).rotateZ(Math.PI / 2), silver(f, { rough: 0.08, worn: 0 }), [-L / 2 - 0.0046, 0, 0], [0, 0, 0], stem);
    f.put(new THREE.CapsuleGeometry(0.0022, 0.0072, 8, 20).rotateZ(Math.PI / 2), glass(f), [-L / 2 - 0.0046, 0, 0], [0, 0, 0], stem);
    f.part('glass', stem, 0.003);
    f.own = { hinge, stem, thread, reads: 37.4 };
    f.own.show = (d) => { f.own.reads = d; thread.scale.x = along(d) + 0.05; };
    f.own.show(37.4);
    hinge.rotation.x = 0;
    stem.visible = true;
    f.state.open = false;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (part === 'lid' || !state.open) {
      state.open = !state.open;
      f.say('lid', state.open);
      const from = o.hinge.rotation.x;
      f.run('lid', 0.6, (p) => { o.hinge.rotation.x = lerp(from, state.open ? -1.95 : 0, p); });
      state.says = state.open ? 'Shake it down first' : undefined;
      state.ready = false;
      return;
    }
    state.busy = true;
    if (!state.ready) {
      const from = o.reads;
      f.say('shake');
      f.run('shake', 0.8, (p) => { const k = Math.sin(p * Math.PI); o.stem.position.set(0, 0.0108 + 0.03 * k, 0.006 * k); o.stem.rotation.set(0, Math.sin(p * TAU * 4) * 0.5 * k, Math.sin(p * TAU * 4 + 1) * 0.12 * k); o.show(lerp(from, 34.2, clamp(p * 1.3))); }, { then: () => { state.busy = false; state.ready = true; state.says = 'Down it goes. Now hold it a moment'; } });
      return;
    }
    // What it makes of you, at this hour and with the ship as she is.
    const n = state.n = (state.n ?? 0) + 1;
    const { hour } = f;
    const fast = (f.drive.flight ?? 0) > 0.2, late = hour < 5 || hour > 23;
    const [to, says] = fast ? [38.6, 'Thirty-eight six. That is not a fever, that is travelling'] : f.waiting ? [37.9, 'A little warm. Somebody is waiting for you'] : late ? [36.2, 'Low. That is only the hour. Go to bed'] : n % 4 === 1 ? [37, 'Thirty-seven. Human. We shall say no more about it'] : n % 4 === 2 ? [36.9, 'Thirty-six nine. You asked it twice, you know'] : n % 4 === 3 ? [42.7, 'It is showing off now'] : [37, 'Thirty-seven, and it would like to be left alone'];
    const from = o.reads;
    f.say('rise');
    f.run('hold', 2, (p) => { const k = Math.min(1, p * 5, (1 - p) * 5); o.stem.position.y = 0.0108 + 0.016 * k; o.stem.rotation.x = 0.35 * k; o.show(lerp(from, to, clamp((p - 0.1) * 1.3))); }, { then: () => { state.busy = false; state.ready = false; state.says = says; if (to > 42) f.say('crack'); } });
  },
  sonic(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (!state.open || part === 'lid') { f.spec.work(f, 'lid'); return; }
    state.busy = true;
    const from = o.reads;
    f.say('cold');
    f.run('hold', 1.8, (p) => { const k = Math.min(1, p * 5, (1 - p) * 5); o.stem.position.y = 0.0108 + 0.016 * k; o.show(lerp(from, 33.1, p)); }, { then: () => { state.busy = false; state.ready = true; state.says = 'Fifteen degrees. Perfectly normal, for its owner'; } });
  },
  left(f) {
    const { own: o, state } = f;
    f.stop('hold');
    f.stop('shake');
    Object.assign(state, { open: false, ready: false, busy: false, says: undefined });
    f.run('lid', 0.3, (p) => { o.hinge.rotation.x = -1.95 * (1 - p) * (o.hinge.rotation.x < -0.01 ? 1 : 0); });
  },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.38, y - s * 0.08, s * 0.76, s * 0.18);
    h.line([x - s * 0.3, y + s * 0.01], [x + s * 0.32, y + s * 0.01]);
    h.loop(x - s * 0.32, y + s * 0.01, s * 0.03, s * 0.02);
    for (let k = 0; k < 11; k += 1) h.line([x - s * 0.18 + k * s * 0.04, y + s * 0.02], [x - s * 0.18 + k * s * 0.04, y + s * (k % 5 ? 0.05 : 0.075)], 0.9);
    h.curve([[x - s * 0.38, y - s * 0.08], [x - s * 0.33, y - s * 0.26], [x + s * 0.43, y - s * 0.26], [x + s * 0.38, y - s * 0.08]]);
  },
};
