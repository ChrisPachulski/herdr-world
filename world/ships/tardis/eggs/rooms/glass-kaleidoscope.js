// A brass kaleidoscope left on the ledge under the windows of the glass way, across from the bench. Taken up it is looked into; the end turns, and
// each turn falls into another pattern: stars, leaves, roundels, a rose of clocks. In flight it stops pretending to
// be bits of glass and shows where the ship is going. Turn it often enough and something at the far end
// has its eye to the glass as well.
import { THREE, TAU, hash, clamp, lerp, brass, copper, own, group, words, rope, turned, join, screw, heightTex, canvasTex, SERIF } from './bits.js';

const SAYS = ['Broken glass and three mirrors', 'Leaves, and it is always autumn', 'Roundels. It has been looking at the walls', 'Clocks. None of them agree', 'Somebody is looking back'];

export default {
  id: 'glass-kaleidoscope',
  name: 'A kaleidoscope, looked into from both ends',
  room: 'glass',
  place: { at: [2.445, 1.0, 9.6], turn: 0.5 },
  line: (f) => f.state.says ?? 'A kaleidoscope. Put your eye to it',
  hold: { face: [0, 0, 0], size: 0.066, at: [0, 0.0215, 0.05] },
  parts: { collar: 'Turn it', eye: 'Turn it' },
  sound: {
    fall: (s, n) => { for (let k = 0; k < 14; k += 1) s.ring(2200 + 2600 * hash(k * 3.1 + n), { at: 0.04 * k + 0.05 * hash(k + n), for: 0.22, loud: 0.09 }); s.noise({ band: 5200, q: 2, for: 0.5, loud: 0.07 }); s.tick({ loud: 0.2, pitch: 1500 }); },
    note: (s, n) => s.ring([659, 587, 784, 523, 330][n], { for: 2.4, loud: 0.2, at: 0.35 }),
    look: (s) => { s.tone({ pitch: 98, to: 92, for: 1.8, loud: 0.4, rise: 0.4 }); s.tick({ at: 1.1, loud: 0.3, pitch: 900 }); s.tick({ at: 1.25, loud: 0.3, pitch: 1000 }); },
  },
  make(f) {
    const R = 0.0205, L = 0.142, y = 0.0215;
    const chased = heightTex(512, 512, (pen, w, h) => { pen.lineCap = 'round'; for (let k = 0; k < 7; k += 1) { const base = (k + 0.5) * (h / 7); for (let q = 0; q < 8; q += 1) { const x = (q + (k % 2) * 0.5) * (w / 8); pen.strokeStyle = q % 2 ? '#E8E8E8' : '#1C1C1C'; pen.lineWidth = 5; pen.beginPath(); for (let i = 0; i < 26; i += 1) { const a = i * 0.36, r = 25 * (1 - i / 28); pen.lineTo(x + Math.cos(a) * r, base + Math.sin(a) * r); } pen.stroke(); } } pen.strokeStyle = '#F0F0F0'; pen.lineWidth = 7; for (let k = 0; k <= 7; k += 1) { pen.beginPath(); pen.moveTo(0, k * (h / 7)); pen.lineTo(w, k * (h / 7)); pen.stroke(); } });
    const barrel = group(f, [0, y, 0]);
    f.put(turned([[R * 0.93, -L / 2 + 0.024], [R * 0.93, L / 2 - 0.012]], { sides: 64, flat: false }).rotateX(Math.PI / 2), brass(f, { height: chased, deep: 0.0009, worn: 0.5 }), [0, 0, 0], [0, 0, 0], barrel);
    f.put(turned([[R * 0.72, L / 2 - 0.0005], [R * 0.8, L / 2 + 0.0008], [R * 0.95, L / 2], [R, L / 2 - 0.0025], [R * 0.99, L / 2 - 0.007], [R * 0.93, L / 2 - 0.0095], [R * 0.99, L / 2 - 0.0115], [R * 0.99, L / 2 - 0.0145], [R * 0.93, L / 2 - 0.016]].reverse(), { sides: 72 }).rotateX(Math.PI / 2), brass(f, { rough: 0.18 }), [0, 0, 0], [0, 0, 0], barrel);
    const collar = group(f, [0, 0, 0], [0, 0, 0], barrel);
    f.put(turned([[0, -L / 2], [R * 0.86, -L / 2], [R * 1.04, -L / 2 + 0.0014], [R * 1.08, -L / 2 + 0.004], [R * 1.08, -L / 2 + 0.019], [R * 1.03, -L / 2 + 0.0222], [R * 0.94, -L / 2 + 0.0228]], { sides: 144, wave: (a, i) => (i === 3 || i === 4 ? 1 + 0.02 * Math.sign(Math.sin(a * 36)) : 1) }).rotateX(Math.PI / 2), copper(f), [0, 0, 0], [0, 0, 0], collar);
    f.part('collar', collar, 0.004);
    // Two little feet so that it does not roll off a column.
    f.put(join([-1, 1].flatMap((z) => [-1, 1].map((x) => [new THREE.SphereGeometry(0.0034, 16, 12), [x * 0.0108, 0.0034, z * 0.034]]))), brass(f));
    // What is seen in it: bits, folded six ways, a different sort at each turn; the eye; the vortex.
    const u = { uN: { value: 0 }, uWas: { value: 0 }, uMix: { value: 1 }, uTurn: { value: 0 }, uFly: { value: 0 }, uBlink: { value: 0 }, uLook: { value: new THREE.Vector2() }, uLit: { value: 0.5 } };
    const eye = f.put(new THREE.CircleGeometry(R * 0.745, 64), own(f, `
      vec2 p = (vUvs - 0.5) * 2.0;
      vec3 c = mix(sight(p, uWas), sight(p, uN), uMix);
      c = mix(c, vortex(p), uFly);
      float r = length(p);
      c *= smoothstep(1.02, 0.82, r) * (0.55 + 0.6 * uLit);
      c += vec3(1.0, 0.92, 0.8) * 0.1 * smoothstep(0.08, 0.0, abs(p.x + p.y * 0.4 + 0.5)) * (1.0 - r);
      out_.rgb = pow(max(c, vec3(0.0)), vec3(1.5)) * 1.05;`, { uniforms: u, head: `
      vec3 gem(float h) { return h < 0.16 ? vec3(0.95, 0.12, 0.1) : h < 0.32 ? vec3(1.0, 0.62, 0.08) : h < 0.48 ? vec3(0.12, 0.55, 0.95) : h < 0.64 ? vec3(0.1, 0.72, 0.42) : h < 0.8 ? vec3(0.62, 0.2, 0.85) : vec3(1.0, 0.9, 0.66); }
      vec2 fold(vec2 p, float n) { float a = atan(p.x, p.y) + uTurn * 0.4, s = 6.2832 / n; a = abs(mod(a + s * 0.5, s) - s * 0.5); return length(p) * vec2(sin(a), cos(a)); }
      vec3 sight(vec2 p, float n) {
        float r = length(p);
        if (n > 3.5) {
          // An eye, at the far end of a brass tube, that follows and blinks.
          vec3 tube = vec3(0.34, 0.2, 0.08) * (0.4 + 0.6 * smoothstep(0.5, 1.0, r)) * (0.8 + 0.2 * sin(r * 60.0));
          vec2 q = p / 0.62;
          float open = (1.0 - uBlink) * 0.62;
          float lid = open * (1.0 - q.x * q.x * 0.8);
          float inside = smoothstep(0.02, -0.03, abs(q.y) - lid) * step(abs(q.x), 1.08);
          vec2 g = q - uLook * 0.3;
          float ir = length(g);
          float a = atan(g.y, g.x);
          vec3 iris = mix(vec3(0.2, 0.42, 0.5), vec3(0.62, 0.46, 0.16), smoothstep(0.34, 0.16, ir)) * (0.65 + 0.5 * n21(vec2(a * 9.0, ir * 6.0)));
          vec3 ball = vec3(0.88, 0.84, 0.78) * (1.0 - 0.45 * smoothstep(0.4, 1.0, length(q)));
          ball = mix(ball, iris, smoothstep(0.4, 0.38, ir));
          ball = mix(ball, vec3(0.02, 0.01, 0.02), smoothstep(0.41, 0.37, ir) * smoothstep(0.33, 0.39, ir) * 0.7);
          ball = mix(ball, vec3(0.01), smoothstep(0.17, 0.15, ir));
          ball += vec3(1.0) * smoothstep(0.06, 0.04, length(g - vec2(-0.1, 0.12)));
          vec3 skin = vec3(0.72, 0.46, 0.33) * (0.55 + 0.45 * smoothstep(1.2, 0.2, r)) * (1.0 - 0.35 * smoothstep(0.1, 0.0, abs(abs(q.y) - lid - 0.12)));
          vec3 face = mix(skin, ball, inside);
          return mix(face, tube, smoothstep(0.86, 0.9, r));
        }
        vec2 q = fold(p, n > 2.5 ? 12.0 : n > 1.5 ? 8.0 : 6.0);
        // Light through a heap of bits: each layer a scatter of one shape, laid over the last.
        vec3 c = vec3(1.0, 0.93, 0.8);
        for (int i = 0; i < 4; i++) {
          float k = float(i) + n * 7.0;
          float a = k * 1.7 + uTurn * (0.9 + 0.2 * float(i)) + 0.03 * sin(uTime * 0.6 + k);
          vec2 w = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * (3.1 + float(i) * 1.1) + k * 3.7;
          vec2 cell = floor(w), z = fract(w) - 0.5;
          float h = h21(cell + k), t = h21(cell + k + 5.0) * 6.28;
          z = mat2(cos(t), sin(t), -sin(t), cos(t)) * z;
          float d;
          if (n < 0.5) d = max(abs(z.x) * 1.2 + abs(z.y) * 0.6, abs(z.y)) - 0.36;
          else if (n < 1.5) d = length(vec2(abs(z.x) + 0.19, z.y)) - 0.44;
          else if (n < 2.5) d = length(z) - 0.42;
          else d = max(length(z) - 0.44, 0.0 - (length(z) - 0.05));
          float on = smoothstep(0.02, -0.02, d) * step(0.22, h);
          vec3 g = n > 0.5 && n < 1.5 ? mix(vec3(0.95, 0.4, 0.06), vec3(0.62, 0.72, 0.12), fract(h * 7.0)) * (0.9 + 0.3 * smoothstep(0.03, 0.0, abs(z.x))) : n > 1.5 && n < 2.5 ? mix(vec3(1.0, 0.5, 0.12), vec3(1.0, 0.9, 0.62), exp(-dot(z, z) * 12.0)) * (0.75 + 0.35 * step(0.5, fract(length(z) * 11.0))) : gem(fract(h * 5.0));
          if (n > 2.5) { float hand = min(abs(z.x) + step(z.y, 0.0), abs(z.y) + step(z.x, 0.0)); g = mix(vec3(0.98, 0.94, 0.82), gem(fract(h * 5.0)), smoothstep(0.34, 0.38, length(z))); g = mix(g, vec3(0.1, 0.06, 0.05), smoothstep(0.035, 0.02, hand) * step(length(z), 0.32)); }
          c = mix(c, c * g * 1.12, on);
          c = mix(c, vec3(1.0, 0.97, 0.9), smoothstep(0.03, 0.0, abs(d + 0.012)) * step(0.22, h) * 0.35);
        }
        // The mirrors' seams.
        return c * (0.9 + 0.1 * smoothstep(0.0, 0.02, q.x)) * 0.95;
      }
      vec3 vortex(vec2 p) {
        float r = length(p), a = atan(p.y, p.x);
        float z = 0.35 / max(r, 0.02);
        float s = fbm(vec2(a * 1.9 + z * 0.9 + sin(uTime * 0.4) * 1.5, z * 1.3 - uTime * 2.4));
        float t = fbm(vec2(a * 3.8 - z * 1.4, z * 2.0 - uTime * 3.1) + 4.0);
        vec3 c = mix(vec3(0.03, 0.08, 0.3), vec3(0.2, 0.55, 1.0), smoothstep(0.35, 0.75, s));
        c += vec3(1.0, 0.42, 0.14) * smoothstep(0.56, 0.86, t) * 0.8 + vec3(0.9, 0.96, 1.0) * exp(-r * 9.0) * 1.5;
        return c * (0.65 + 0.5 * r);
      }` }), [0, 0, L / 2 - 0.0012], [0, 0, 0], barrel);
    f.part('eye', eye);
    f.own = { u, collar };
    f.state.n = 0;
    f.state.turns = 0;
  },
  taken(f) { f.state.says = SAYS[f.state.n]; f.run('open', 0.8, (p) => { f.own.u.uLit.value = lerp(0.2, 1, p); }); },
  work(f) {
    const { own: o, state } = f;
    if (state.busy) return;
    state.busy = true;
    state.turns += 1;
    const next = state.turns % 5;
    const at = o.collar.rotation.z, was = o.u.uTurn.value;
    f.say('fall', state.turns);
    f.say('note', next);
    o.u.uWas.value = state.n;
    o.u.uN.value = next;
    state.n = next;
    if (next === 4) f.after(1, () => f.say('look'));
    f.run('turn', 1.15, (p) => { o.collar.rotation.z = at + p * 0.9; o.u.uTurn.value = was + p * 1.6; o.u.uMix.value = clamp(p * 2.2 - 0.5); }, { then: () => { state.busy = false; } });
    state.says = SAYS[next];
  },
  every(f, dt) {
    const { u } = f.own;
    const fly = clamp((f.drive.flight ?? 0) * 1.4);
    u.uFly.value += (fly - u.uFly.value) * Math.min(1, dt * 2);
    if (fly > 0.5 && f.held) f.state.says = 'That is not glass. That is outside';
    if (!f.held) u.uTurn.value += dt * 0.05;
    const blink = f.t % 3.7;
    u.uBlink.value = blink < 0.18 ? Math.sin((blink / 0.18) * Math.PI) : 0;
    const finger = f.finger;
    u.uLook.value.set(clamp(Math.sin(f.t * 0.7) * 0.5 + (finger ? finger.direction.x : 0), -1, 1), clamp(Math.sin(f.t * 0.43 + 1) * 0.35, -1, 1));
  },
  left(f) { f.stop('turn'); f.state.busy = false; f.state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x - s * 0.24, y + s * 0.1, s * 0.11, s * 0.14, -0.3);
    h.loop(x - s * 0.24, y + s * 0.1, s * 0.07, s * 0.09, -0.3);
    h.line([x - s * 0.28, y - s * 0.03], [x + s * 0.26, y - s * 0.22]);
    h.line([x - s * 0.18, y + s * 0.23], [x + s * 0.34, y + s * 0.02]);
    h.curve([[x + s * 0.26, y - s * 0.22], [x + s * 0.36, y - s * 0.14], [x + s * 0.34, y + s * 0.02]]);
    h.line([x + s * 0.13, y - s * 0.17], [x + s * 0.22, y + s * 0.07]);
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; h.line([x - s * 0.24, y + s * 0.1], [x - s * 0.24 + Math.cos(a) * s * 0.06, y + s * 0.1 + Math.sin(a) * s * 0.075], 0.9); }
  },
};
