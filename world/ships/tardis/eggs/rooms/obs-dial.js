// A pocket sundial left on a tread of the observatory's stair: an eight-sided brass plate, a compass let into it, a
// gnomon that folds flat, and thirteen hours. Set up, it finds light of its own and tells the true time where the
// owner is. Asked twice it goes round to the thirteenth hour, which is short, and quiet. After dark it goes by the
// moon. In flight the shadow cannot make up its mind.
import { THREE, TAU, hash, clamp, lerp, brass, steel, silver, glass, own, group, words, rope, turned, join, screw, heightTex, canvasTex, SERIF, FACE } from './bits.js';

const R = 0.034;
const NAMES = ['XII', 'XIII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
// Where an hour of the clock (0 to 12, and the thirteenth between XII and I) stands round the plate.
const bearing = (hour) => { const h = ((hour % 12) + 12) % 12; return h < 1 ? (h * 2 * TAU) / 13 : ((h + 1) * TAU) / 13; };
const spoken = (hour) => { const h = Math.floor(hour), m = Math.round((hour - h) * 60 / 5) * 5; const n = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven']; const name = n[h % 12], next = n[(h + 1) % 12]; return m === 0 || m === 60 ? `${m ? next : name} o’clock` : m === 15 ? `quarter past ${name}` : m === 30 ? `half past ${name}` : m === 45 ? `quarter to ${next}` : m < 30 ? `${m} past ${name}` : `${60 - m} to ${next}`; };

export default {
  id: 'obs-dial',
  name: 'A sundial with thirteen hours',
  room: 'observatory',
  place: { at: [0.46, 1.2, 11.02], turn: 0.9 },
  line: (f) => f.state.says ?? 'A pocket sundial. No sun, so it brings its own',
  hold: { face: [0.98, 0, 0], size: 0.09, at: [0, 0.006, 0] },
  parts: { gnomon: (f) => (f.state.up ? 'The gnomon. Down, and it is dark' : 'The gnomon. It stands up'), plate: 'The hours. Count them', compass: 'The compass. It is not interested in north' },
  sound: {
    up: (s, up) => { s.tick({ loud: 0.4, pitch: up ? 2700 : 1800 }); s.ring(up ? 1760 : 1175, { for: 1, loud: 0.14, at: 0.05 }); },
    sweep: (s) => { s.noise({ band: 1600, to: 3600, q: 3, for: 1.4, loud: 0.12, rise: 0.4 }); s.tone({ pitch: 392, to: 523, for: 1.5, loud: 0.14, rise: 0.4 }); s.ring(1047, { at: 1.4, for: 1.6, loud: 0.2 }); },
    thirteen: (s) => { for (let k = 0; k < 13; k += 1) s.ring(k === 12 ? 622 : 659, { at: k * 0.13, for: k === 12 ? 3 : 0.7, loud: k === 12 ? 0.34 : 0.1 }); s.tone({ pitch: 78, for: 3.4, at: 1.5, loud: 0.4, rise: 0.8 }); },
    needle: (s) => { for (let k = 0; k < 6; k += 1) s.tick({ at: k * 0.09 + 0.04 * hash(k), loud: 0.14, pitch: 3800 }); },
  },
  make(f) {
    const metal = brass(f);
    const eight = (r, h, bevel) => { const g = new THREE.CylinderGeometry(r - bevel, r - bevel, h, 8, 1); return g; };
    const shape = new THREE.Shape();
    for (let k = 0; k < 8; k += 1) { const a = ((k + 0.5) / 8) * TAU; shape[k ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); }
    shape.closePath();
    // The engraving, cut and blacked; the shadow and the light that throws it lie over the same plate.
    const cut = (pen, w, dark) => {
      const c = w / 2;
      pen.strokeStyle = pen.fillStyle = dark;
      pen.lineWidth = w * 0.004;
      for (const k of [0.455, 0.44, 0.335]) { pen.lineWidth = w * (k === 0.455 ? 0.006 : 0.003); pen.beginPath(); pen.arc(c, c, w * k, 0, TAU); pen.stroke(); }
      NAMES.forEach((name, k) => {
        const a = (k / 13) * TAU;
        words(pen, name, c + Math.sin(a) * w * 0.388, c - Math.cos(a) * w * 0.388, w * (k === 1 ? 0.04 : 0.056), { style: '700', color: dark, turn: a });
        pen.lineWidth = w * 0.004;
        pen.beginPath();
        pen.moveTo(c + Math.sin(a) * w * 0.12, c - Math.cos(a) * w * 0.12);
        pen.lineTo(c + Math.sin(a) * w * 0.332, c - Math.cos(a) * w * 0.332);
        pen.stroke();
        for (let q = 1; q < 4; q += 1) { const b = a + (q / 4) * (TAU / 13); pen.lineWidth = w * 0.002; pen.beginPath(); pen.moveTo(c + Math.sin(b) * w * 0.3, c - Math.cos(b) * w * 0.3); pen.lineTo(c + Math.sin(b) * w * 0.332, c - Math.cos(b) * w * 0.332); pen.stroke(); }
      });
      words(pen, 'I COUNT ONLY', c, w * 0.63, w * 0.03, { color: dark, spread: 0.1 });
      words(pen, 'THE HOURS THAT MATTER', c, w * 0.67, w * 0.026, { color: dark, spread: 0.06 });
    };
    const height = heightTex(1024, 1024, (pen, w) => cut(pen, w, '#080808'));
    const map = canvasTex(1024, 1024, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); cut(pen, w, '#3A2208'); });
    const flat = (g) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i += 1) uv.setXY(i, 0.5 + p.getX(i) / (2 * R), 0.5 - p.getZ(i) / (2 * R)); return g; };
    const plate = f.put(flat(new THREE.ExtrudeGeometry(shape, { depth: 0.0008, bevelEnabled: true, bevelSize: 0.0009, bevelThickness: 0.0008, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, 0.0008, 0)), brass(f, { map, height, deep: 0.0007, worn: 0.5 }));
    f.part('plate', plate);
    const u = { uAt: { value: 0 }, uOn: { value: 0 }, uTint: { value: new THREE.Color('#FFE2A0') }, uSoft: { value: 0.02 } };
    const lay = f.put(flat(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2)), own(f, `
      vec2 p = (vUvs - 0.5) * 2.0;
      float r = length(p), a = atan(p.x, p.y);
      float off = abs(atan(sin(a - uAt), cos(a - uAt)));
      // A narrow dark finger from the middle, soft at its tip; the plate lit all round it.
      float wide = 0.055 / max(r, 0.12) * (1.0 - 0.35 * r) + 0.018;
      float shade = smoothstep(wide + uSoft + 0.05 * r, wide - uSoft, off) * smoothstep(0.05, 0.1, r) * smoothstep(0.9, 0.74, r);
      float pool = smoothstep(1.05, 0.2, length(p - vec2(sin(uAt), cos(uAt)) * -0.22));
      vec3 light = uTint * pool * (0.42 + 0.05 * sin(uTime * 2.0 + r * 5.0));
      out_ = vec4(light * (1.0 - shade), uOn * (0.85 * shade + 0.0));`, { uniforms: u, clear: true, raw: true }), [0, 0.00256, 0]);
    // It both darkens and lights: the shadow is laid down, and the light over it adds.
    lay.material.fragmentShader = lay.material.fragmentShader.replace('vec4(out_.rgb * out_.a, out_.a)', 'vec4(out_.rgb * uOn * 0.3, out_.a)');
    lay.userData.unpointed = true;
    // The gnomon: a pierced leaf of brass with a scroll, folding on a pin.
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.lineTo(0.0205, 0);
    leaf.quadraticCurveTo(0.0195, 0.0035, 0.015, 0.0052);
    leaf.bezierCurveTo(0.0105, 0.0062, 0.0095, 0.0125, 0.0012, 0.0172);
    leaf.quadraticCurveTo(0.0022, 0.008, 0, 0);
    const hole = new THREE.Path();
    hole.absellipse(0.0068, 0.0042, 0.0034, 0.0022, 0, TAU, true, 0.4);
    leaf.holes.push(hole);
    const gnomon = group(f, [0, 0.0027, 0]);
    f.put(new THREE.ExtrudeGeometry(leaf, { depth: 0.0007, bevelEnabled: true, bevelSize: 0.0002, bevelThickness: 0.0002, bevelSegments: 2, curveSegments: 14 }).translate(-0.004, 0, -0.00035).rotateY(Math.PI / 2), brass(f, { rough: 0.18 }), [0, 0.0004, 0], [0, 0, 0], gnomon);
    f.put(join([-1, 1].map((s) => [new THREE.CylinderGeometry(0.0011, 0.0011, 0.0026, 16), [0, 0.0006, s * 0.0068 - 0.0062], [Math.PI / 2, 0, 0]])), metal, [0, 0, 0], [0, 0, 0], gnomon);
    f.part('gnomon', gnomon, 0.004);
    // The compass, let in below the middle.
    const well = group(f, [0, 0.0026, 0.0232]);
    f.put(turned([[0.0062, 0.0001], [0.0074, 0.0009], [0.0078, 0.0009], [0.008, 0]], { sides: 44 }), metal, [0, 0, 0], [0, 0, 0], well);
    f.put(turned([[0, 0.0002], [0.0066, 0.0002]].reverse(), { sides: 40 }), f.finish({ ink: '#8E836A', side: THREE.DoubleSide, rough: 0.7, worn: 0.3, map: canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#F2E8D0'; pen.fillRect(0, 0, w, w); for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU, l = k % 2 ? 0.22 : 0.4; for (const s of [-1, 1]) { pen.fillStyle = s > 0 ? '#1A2A4A' : '#8A2A1A'; pen.beginPath(); pen.moveTo(w / 2, w / 2); pen.lineTo(w / 2 + Math.sin(a + s * 0.3) * w * 0.1, w / 2 - Math.cos(a + s * 0.3) * w * 0.1); pen.lineTo(w / 2 + Math.sin(a) * w * l, w / 2 - Math.cos(a) * w * l); pen.fill(); } } }) }), [0, 0, 0], [0, 0, 0], well);
    const needle = group(f, [0, 0.00075, 0], [0, 0, 0], well);
    const point = new THREE.Shape([[0, 0.0055], [0.0008, 0], [0, -0.0055], [-0.0008, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    f.put(new THREE.ExtrudeGeometry(point, { depth: 0.0002, bevelEnabled: false }).rotateX(-Math.PI / 2), steel(f, { ink: '#3A5A9A', rough: 0.2 }), [0, 0, 0], [0, 0, 0], needle);
    f.put(turned([[0.0074, 0.0008], [0.005, 0.0016], [0, 0.002]], { sides: 36 }), glass(f), [0, 0, 0], [0, 0, 0], well);
    f.part('compass', well, 0.002);
    f.put(join([[0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([x, z]) => [screw(0.0013, x * 3 + z), [x * R * 0.99, 0.0024, z * R * 0.99]])), steel(f));
    const sun = f.halo('#FFE2A0', 0.02);
    f.body.add(sun);
    f.own = { gnomon, u, needle, sun, spin: 0.7, speed: 0, at: 0 };
    f.own.fold = (v) => { gnomon.rotation.z = (1 - v) * (Math.PI / 2 - 0.02); u.uOn.value = clamp(v * 1.6 - 0.6); f.own.high = v; };
    f.own.fold(0);
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'compass') { f.say('needle'); o.speed += 9 + 5 * hash(f.count); state.says = 'It points at whatever is most interesting. Hello'; return; }
    if (part === 'gnomon' || !state.up) {
      state.up = !state.up;
      f.say('up', state.up);
      f.spring('fold', state.up ? 1 : 0, o.fold, { stiff: 130, damp: 14, from: o.high });
      if (!state.up) { state.says = undefined; state.odd = false; return; }
      f.say('sweep');
      const night = f.hour < 6 || f.hour >= 20;
      o.u.uTint.value.set(night ? '#BFD8FF' : '#FFE2A0');
      state.night = night;
      const to = bearing(f.hour);
      f.run('sweep', 1.6, (p) => { o.at = lerp(to - 2.6, to, p); });
      state.says = `${night ? 'By the moon, ' : 'By the sun, '}${spoken(f.hour)}`;
      return;
    }
    state.odd = !state.odd;
    const from = o.at, to = state.odd ? TAU / 13 : bearing(f.hour);
    const far = ((to - from) % TAU + TAU) % TAU;
    f.say(state.odd ? 'thirteen' : 'sweep');
    f.run('sweep', state.odd ? 1.9 : 1.4, (p) => { o.at = from + far * p; });
    state.says = state.odd ? 'Thirteen o’clock. Nobody is about, and the garden is open' : `Back to ${spoken(f.hour)}`;
  },
  every(f, dt) {
    const { own: o } = f;
    const lost = clamp(f.drive.flight ?? 0);
    // The needle settles on the eye that is looking at it, and shivers.
    const want = Math.atan2(-f.eye.x, -(f.eye.z - 0.023));
    const off = Math.atan2(Math.sin(want - o.spin), Math.cos(want - o.spin));
    o.speed += (off * 26 - o.speed * 1.9) * dt + (hash(Math.floor(f.t * 6)) - 0.5) * dt * 2;
    o.spin += o.speed * dt;
    o.needle.rotation.y = o.spin + Math.PI;
    o.u.uAt.value = o.at + lost * (Math.sin(f.t * 1.9) * 2.4 + Math.sin(f.t * 4.3) * 0.8);
    const a = o.u.uAt.value + Math.PI;
    o.sun.position.set(Math.sin(a) * 0.052, 0.012 + 0.026 * o.high, -Math.cos(a) * 0.052);
    o.sun.set(o.u.uOn.value * 0.6, 0.014 + 0.002 * Math.sin(f.t * 3), f.state.night ? '#CFE2FF' : '#FFDC90');
  },
  left(f) { if (f.state.up) { f.state.up = f.state.odd = false; f.spring('fold', 0, f.own.fold, { stiff: 200, damp: 28, from: f.own.high }); } f.state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.curve(Array.from({ length: 9 }, (_, k) => { const a = ((k + 0.5) / 8) * TAU; return [x + Math.cos(a) * s * 0.36, y + Math.sin(a) * s * 0.36]; }));
    h.loop(x, y, s * 0.27);
    for (let k = 0; k < 13; k += 1) { const a = (k / 13) * TAU; h.line([x + Math.sin(a) * s * 0.21, y - Math.cos(a) * s * 0.21], [x + Math.sin(a) * s * 0.27, y - Math.cos(a) * s * 0.27], 1); }
    h.curve([[x, y], [x + s * 0.02, y - s * 0.18], [x + s * 0.12, y - s * 0.02], [x, y]]);
    h.shade(x - s * 0.18, y - s * 0.02, s * 0.18, s * 0.05, 3);
  },
};
