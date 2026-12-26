// The pulse recorder, on the dispensary's counter: a mahogany stand, a drum of smoked paper that turns by
// clockwork, a rubber bulb on a tube, and two needles. One needle is usual. Wound, it draws a pulse; the bulb
// pressed, it draws yours, one heart; the second needle let down, it draws the doctor's, whose two
// hearts answer each other. A sonic makes it draw a word instead.
import { THREE, TAU, hash, clamp, lerp, brass, steel, wood, silver, group, words, rope, turned, slab, weld, gear, screw, foot, knob, windingKey, folded, heightTex, canvasTex, FACE, SERIF } from './bits.js';
import { script } from '../kit.js';

const PW = 1024, PH = 256;                            // the smoked paper, once round
const DRUM = { r: 0.031, h: 0.058, y: 0.031, x: -0.028 };

// A heartbeat's shape, u from 0 to 1 through one beat.
const beat = (u) => 1.0 * Math.exp(-(((u - 0.16) / 0.018) ** 2)) - 0.32 * Math.exp(-(((u - 0.205) / 0.02) ** 2)) - 0.14 * Math.exp(-(((u - 0.12) / 0.014) ** 2)) + 0.2 * Math.exp(-(((u - 0.42) / 0.055) ** 2)) + 0.12 * Math.exp(-(((u - 0.05) / 0.03) ** 2));

export default {
  id: 'sick-hearts',
  name: 'A pulse recorder with two needles',
  room: 'sickbay',
  place: { at: [-7.58, 1.3, 4.3], turn: Math.PI / 2 },
  line: (f) => f.state.says ?? 'Pulse recorder. One needle is usual',
  hold: { face: [0.42, -0.2, 0], size: 0.165 },
  parts: {
    key: (f) => (f.state.wound ? 'Wound, and ticking' : 'The key. It wants winding'),
    bulb: 'The bulb. Hold it, and keep still',
    second: (f) => (f.state.two ? 'The second needle. Down' : 'A second needle. Now why would it need that'),
    drum: 'The drum. A clean sheet, if you like',
  },
  sound: {
    wind: (s) => { for (let k = 0; k < 9; k += 1) s.tick({ at: k * 0.085, loud: 0.3, pitch: 1700 + (k % 3) * 160 }); },
    thump: (s, high) => { s.tone({ pitch: high ? 74 : 60, to: 38, for: 0.16, loud: 0.9, rise: 0.008 }); s.tone({ pitch: high ? 66 : 54, to: 36, for: 0.14, loud: 0.55, at: 0.17, rise: 0.008 }); },
    squeeze: (s) => { s.noise({ band: 700, to: 300, q: 1.4, for: 0.28, loud: 0.35, rise: 0.05 }); },
    down: (s) => { s.tick({ loud: 0.3, pitch: 2800 }); s.noise({ band: 5200, q: 5, for: 0.4, at: 0.05, loud: 0.08 }); },
    sheet: (s) => s.page({ loud: 0.4 }),
    word: (s) => { s.tone({ wave: 'sawtooth', pitch: 1500, to: 2100, warble: [30, 160], band: 2300, for: 1.1, loud: 0.14, fall: 'held' }); s.ring(587, { at: 1.3, for: 2.2, loud: 0.2 }); s.ring(880, { at: 1.5, for: 2, loud: 0.16 }); },
  },
  make(f) {
    const metal = brass(f), dark = steel(f, { ink: '#4E5A68', rough: 0.26 });
    f.put(weld([[slab(0.158, 0.098, 0.014, { round: 0.006, edge: 0.004 }), [0, 0.0135, 0], [-Math.PI / 2, 0, 0]], [slab(0.146, 0.086, 0.007, { round: 0.005, edge: 0.0025 }), [0, 0.0235, 0], [-Math.PI / 2, 0, 0]]]), wood(f, 'mahogany'));
    f.put(weld([-1, 1].flatMap((x) => [-1, 1].map((z) => [foot(0.007, 0.0075), [x * 0.066, 0, z * 0.037]]))), metal);
    f.put(slab(0.046, 0.0115, 0.0012, { round: 0.001 }), brass(f, { map: canvasTex(460, 115, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'ROYAL HOPE, WARD 11', w / 2, h * 0.36, 36, { width: w * 0.88, spread: 0.06 }); words(pen, 'return to the Moon', w / 2, h * 0.72, 30, { style: 'italic 500', width: w * 0.8 }); }) }), [0.033, 0.0136, 0.0494]);

    // The drum on its spindle, the paper blackened over a lamp and pasted round it.
    const paper = document.createElement('canvas');
    paper.width = PW;
    paper.height = PH;
    const pen = paper.getContext('2d');
    const smoke = () => {
      pen.fillStyle = '#17120E';
      pen.fillRect(0, 0, PW, PH);
      for (let k = 0; k < 260; k += 1) { const [x, y, r] = [hash(k * 3.1) * PW, hash(k * 5.9) * PH, 12 + 60 * hash(k * 7.3)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 2 ? 'rgba(70,54,40,0.16)' : 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
      pen.fillStyle = '#D9C8A2';
      pen.fillRect(0, 0, PW, 9);
      pen.fillRect(0, PH - 9, PW, 9);
      pen.fillStyle = 'rgba(217,200,162,0.5)';
      for (let k = 0; k < 64; k += 1) pen.fillRect((k * PW) / 64, PH - 22, 1.5, k % 4 ? 5 : 12);
      const seam = pen.createLinearGradient(0, 0, 9, 0);
      seam.addColorStop(0, '#D9C8A2');
      seam.addColorStop(1, 'rgba(217,200,162,0)');
      pen.fillStyle = seam;
      pen.fillRect(0, 0, 9, PH);
    };
    smoke();
    const trace = new THREE.CanvasTexture(paper);
    trace.colorSpace = THREE.SRGBColorSpace;
    trace.wrapS = THREE.RepeatWrapping;
    trace.anisotropy = 8;
    const drum = group(f, [DRUM.x, DRUM.y, 0]);
    f.put(new THREE.CylinderGeometry(DRUM.r, DRUM.r, DRUM.h, 72, 1, true).translate(0, DRUM.h / 2 + 0.002, 0), f.finish({ map: trace, rough: 0.75, worn: 0.1 }), [0, 0, 0], [0, 0, 0], drum);
    f.put(weld([0, DRUM.h + 0.002].map((y, k) => [turned(k ? [[DRUM.r + 0.0006, -0.001], [DRUM.r + 0.0014, 0.0004], [DRUM.r, 0.0018], [DRUM.r * 0.82, 0.0018], [DRUM.r * 0.78, 0.0008], [0.006, 0.0008], [0.005, 0.003], [0.0028, 0.0036], [0.0026, 0.012], [0.0034, 0.0132], [0.002, 0.0155], [0, 0.016]] : [[0, 0], [DRUM.r, 0], [DRUM.r + 0.0014, 0.0012], [DRUM.r + 0.0006, 0.0026]], { sides: 64 }), [0, y, 0]])), metal, [0, 0, 0], [0, 0, 0], drum);
    f.part('drum', drum);
    f.put(gear(DRUM.r * 1.02, 60, 0.0016, 0.1, 6), metal, [DRUM.x, 0.0278, 0]);
    // The clockwork, in a glazed brass box: two wheels one can see, and the key at its side.
    const box = [0.037, 0.027, -0.0235];
    f.put(weld([[slab(0.052, 0.034, 0.0016, { round: 0.003 }), [box[0], 0.027 + 0.017, -0.0335]], [slab(0.052, 0.034, 0.0016, { round: 0.003 }), [box[0], 0.027 + 0.017, -0.0135]], ...[-1, 1].flatMap((x) => [-1, 1].map((y) => [new THREE.CylinderGeometry(0.0013, 0.0013, 0.022, 14), [box[0] + x * 0.0225, 0.044 + y * 0.0135, -0.0235], [Math.PI / 2, 0, 0]]))]), metal);
    f.put(weld([-1, 1].flatMap((x) => [-1, 1].map((y) => [screw(0.0021, x + y), [box[0] + x * 0.0225, 0.044 + y * 0.0135, -0.0127], [Math.PI / 2, 0, 0]]))), dark);
    const wheels = [[-0.008, 0.044, 0.0125, 34], [0.0105, 0.0475, 0.0085, 22], [0.0125, 0.0365, 0.006, 16]].map(([x, y, r, teeth]) => { const at = group(f, [box[0] + x, y, -0.0118], [Math.PI / 2, 0, 0]); f.put(gear(r, teeth, 0.0013, 0.18, 5), metal, [0, 0, 0], [0, 0, 0], at); f.put(screw(0.0017, 0.4), dark, [0, 0.0013, 0], [0, 0, 0], at); return at; });
    const key = group(f, [0.063, 0.044, -0.0235], [0, Math.PI / 2, 0]);
    const keyTurn = group(f, [0, 0, 0.002], [0, 0, 0], key);
    f.put(windingKey(0.0135), metal, [0, 0, 0], [0, 0, 0], keyTurn);
    f.part('key', key, 0.004);

    // Two needles, each on its own pillar's pivot, the second folded up out of the way.
    f.put(weld([[turned([[0.006, 0], [0.0062, 0.0014], [0.003, 0.003], [0.0022, 0.006], [0.0022, 0.064], [0.0034, 0.0655], [0.0036, 0.068], [0.002, 0.0705], [0, 0.0712]], { sides: 28 }), [0.031, 0.027, 0.0145]]]), metal);
    const needle = (y) => {
      const pivot = group(f, [0.031, y, 0.0145]);
      const arm = group(f, [0, 0, 0], [0, 0, 0], pivot);
      const tip = [DRUM.x + 0.0095 - 0.031, 0, DRUM.r * 0.955 - 0.0145];
      f.put(weld([[rope([[0.013, 0, -0.0052], [0, 0, 0], [tip[0] * 0.5, 0.0008, tip[2] * 0.5 + 0.0024], [tip[0], 0, tip[2] + 0.0009]], (u) => 0.00072 - 0.00046 * u, { segs: 22, sides: 8 })], [turned([[0, 0.0036], [0.0028, 0.0034], [0.0032, 0], [0.0028, -0.0034], [0, -0.0036]], { sides: 22 })], [new THREE.SphereGeometry(0.0026, 16, 12), [0.013, 0, -0.0052]]]), dark, [0, 0, 0], [0, 0, 0], arm);
      return { pivot, arm };
    };
    const first = needle(DRUM.y + 0.002 + DRUM.h * 0.68), second = needle(DRUM.y + 0.002 + DRUM.h * 0.3);
    f.part('second', second.pivot, 0.004);

    // The bulb, red rubber with a seam, on its tube to the pillar.
    const rubber = f.finish({ ink: '#8E2A1C', rough: 0.55, coat: 0.25, soft: 0.35, worn: 0.4, dirt: '#3A120C' });
    const bulb = group(f, [0.0565, 0.0385, 0.026]);
    f.put(folded([[0, -0.0112], [0.006, -0.0105], [0.0108, -0.0055], [0.0118, 0.001], [0.0098, 0.0075], [0.005, 0.0125], [0.0034, 0.0155], [0.0038, 0.0165], [0, 0.0168]], (a) => 1 + 0.035 * Math.exp(-((Math.sin(a) / 0.06) ** 2)), { sides: 48, n: 24 }), rubber, [0, 0, 0], [0, 0, 0.9], bulb);
    f.part('bulb', bulb, 0.003);
    f.put(rope([[0.0435, 0.0488, 0.026], [0.036, 0.055, 0.0285], [0.0345, 0.045, 0.031], [0.0385, 0.0305, 0.0325], [0.033, 0.029, 0.0215], [0.0315, 0.034, 0.0165]], 0.0021, { segs: 44, sides: 10 }), rubber);
    f.own = { drum, wheels, keyTurn, first, second, bulb, pen, trace, smoke, at: 0, spin: 0, last: 0, amp: [0, 0], y: [0, 0], squash: 0 };
    second.arm.rotation.z = -0.5;
    second.arm.rotation.y = 0.35;
    Object.assign(f.state, { wound: 0, two: false, heart: false });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'drum') {
      f.say('sheet');
      f.run('sheet', 0.5, (p) => { o.drum.rotation.y = o.spin + p * TAU; }, { then: () => { o.smoke(); o.trace.needsUpdate = true; state.word = false; state.says = 'A clean sheet'; } });
      return;
    }
    if (part === 'second' || (!part && state.heart && !state.two)) {
      if (!state.wound) { state.says = 'It is not wound'; return; }
      state.two = !state.two;
      f.say('down');
      f.spring('second', state.two ? 0 : 1, (v) => { o.second.arm.rotation.z = -0.5 * v; o.second.arm.rotation.y = 0.35 * v; }, { from: state.two ? 1 : 0, damp: 15 });
      state.heart ||= state.two;
      state.says = state.two ? 'Two hearts. The last patient must have been the doctor' : 'One heart again. Quieter, isn’t it';
      return;
    }
    if (part === 'bulb' || (!part && state.wound && !state.heart)) {
      if (!state.wound) { state.says = 'It is not wound'; f.say('squeeze'); return; }
      f.say('squeeze');
      f.run('bulb', 0.5, (p) => { const k = Math.sin(p * Math.PI); o.bulb.scale.set(1 + 0.1 * k, 1 - 0.3 * k, 1 + 0.1 * k); });
      state.heart = !state.heart || state.two;
      state.says = state.two ? 'Four beats and it does not think that odd' : state.heart ? (f.drive.flight > 0.2 ? 'That is you. A little fast, but we are moving' : 'That is you. One heart. How do you manage') : 'Flat. You have let go';
      return;
    }
    f.say('wind');
    const from = o.keyTurn.rotation.z;
    f.run('wind', 0.85, (p) => { o.keyTurn.rotation.z = from + p * Math.PI * 1.5 + 0.12 * Math.sin(p * 9 * TAU); });
    state.wound = 46;
    state.says = 'It ticks. Now press the bulb';
  },
  // Its needles go where they are told, and what they are told is a name.
  sonic(f, part) {
    if (!f.state.wound) { f.spec.work(f, 'key'); return; }
    if (part && part !== 'drum') { f.spec.work(f, part); return; }
    f.say('word');
    f.own.smoke();
    f.state.word = true;
    f.state.says = 'It has written a name, and not one it should know';
    f.own.wrote = f.t;
    f.run('word', 1.5, (p) => {
      const { pen, trace } = f.own;
      f.own.smoke();
      pen.save();
      pen.beginPath();
      const mid = f.own.face = ((((-f.own.spin / TAU) % 1) + 1.05) % 1) * PW;
      for (const dx of [-PW, 0, PW]) pen.rect(mid + dx - 120, 0, 240 * p, PH);
      pen.clip();
      for (const dx of [-PW, 0, PW]) script(pen, mid + dx, PH / 2, 96, 12, { ink: '#F2E4C0', weight: 1.9, words: 5 });
      pen.restore();
      trace.needsUpdate = true;
    });
  },
  every(f, dt) {
    const { own: o, state } = f;
    if (!state.wound) return;
    state.wound = Math.max(0, state.wound - dt);
    const run = state.word ? 0 : Math.min(1, state.wound / 2);
    const rate = 0.42 * run;
    if (state.word && f.t - o.wrote > 7) { state.word = false; o.smoke(); o.trace.needsUpdate = true; }
    const before = o.spin;
    o.spin += rate * dt;
    if (!f.tracks.has('sheet')) o.drum.rotation.y = o.spin;
    o.wheels.forEach((w, k) => { w.rotation.y += [1, -1.55, 2.2][k] * dt * 1.4 * run; });
    // Yours, or yours and another a third of a beat behind; quicker while the ship is in flight.
    const pace = 1.05 + 0.7 * clamp(f.drive.flight ?? 0);
    const phase = (f.t * pace) % 1, late = (f.t * pace + 0.62) % 1;
    const y = [state.heart ? beat(phase) : 0, state.two ? beat(late) : 0].map((v, k) => v + 0.012 * Math.sin(f.t * 31 + k * 2));
    if (state.heart && phase < o.last) f.say('thump', false);
    if (state.two && late < (o.lastTwo ?? 0)) f.say('thump', true);
    o.last = phase;
    o.lastTwo = late;
    if (run && !state.word) {
      // The needle's tip scratches the soot away where the paper passes it.
      const { pen } = o;
      const at = (spin) => (((-spin / TAU + 0.047) % 1) + 1) % 1 * PW;
      const [x0, x1] = [at(before), at(o.spin)];
      pen.lineCap = 'round';
      [[0, 0.32, state.heart || true], [1, 0.7, state.two]].forEach(([k, base, on]) => {
        if (!on) return;
        const to = PH * base - y[k] * PH * 0.17, from = o.y[k] || to;
        pen.strokeStyle = 'rgba(244,232,200,0.95)';
        pen.lineWidth = 2.6;
        if (Math.abs(x1 - x0) < PW / 2) { pen.beginPath(); pen.moveTo(x0, from); pen.lineTo(x1, to); pen.stroke(); }
        o.y[k] = to;
      });
      // Soot settles again ahead of it, so that the drum never fills.
      const ahead = (x1 - 16 + PW) % PW;
      pen.fillStyle = 'rgba(23,18,14,0.5)';
      pen.fillRect(ahead - 10, 10, 10, PH - 34);
      o.trace.needsUpdate = true;
    } else o.y = [0, 0];
    o.first.arm.rotation.z = -y[0] * 0.2;
    if (state.two && !f.springs.get('second')?.speed) o.second.arm.rotation.z = -y[1] * 0.2;
    if (!state.wound) state.says = 'It has run down';
  },
  left(f) { if (!f.state.wound) f.state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.38, y + s * 0.2, s * 0.76, s * 0.12);
    h.loop(x - s * 0.14, y - s * 0.22, s * 0.16, s * 0.05);
    h.line([x - s * 0.3, y - s * 0.22], [x - s * 0.3, y + s * 0.19]);
    h.line([x + s * 0.02, y - s * 0.22], [x + s * 0.02, y + s * 0.19]);
    h.curve([[x - s * 0.29, y - s * 0.04], [x - s * 0.2, y - s * 0.04], [x - s * 0.17, y - s * 0.15], [x - s * 0.14, y + s * 0.02], [x - s * 0.1, y - s * 0.04], [x, y - s * 0.04]], 1.2);
    h.line([x + s * 0.02, y - s * 0.03], [x + s * 0.28, y - s * 0.08]);
    h.line([x + s * 0.02, y + s * 0.08], [x + s * 0.28, y + s * 0.02]);
    h.line([x + s * 0.26, y - s * 0.2], [x + s * 0.26, y + s * 0.19]);
  },
};
