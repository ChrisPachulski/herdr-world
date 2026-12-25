// A marble with a world in it, set down in a brass ring in the star chart room's nook so that it should not roll again. Close to, it has
// weather. Flicked, a day goes by on it; warmed in the hand, its clouds part; there is a storm, and then its night side, where
// somebody is signalling with a lamp. It is the world the observatory's orrery is short of, and knows it.
import { THREE, clamp, lerp, smooth, brass, own, rope, turned, TAU } from './bits.js';

const R = 0.0115;

export default {
  id: 'chart-world',
  name: 'A marble with weather',
  room: 'starcharts',
  place: { at: [3.42, 1.1, 1.33], turn: 0.3 },
  line: (f) => f.state.says ?? (f.other('obs-orrery')?.state?.home ? 'A marble. It left its reflection here for company' : 'A marble. It is raining in it'),
  hold: { face: [0.12, 0, 0], size: 0.03, at: [0, R + 0.0015, 0] },
  reach: [0.05, 0.05, 0.05],
  parts: { world: (f) => ['Flick it round', 'Warm it in your hand', 'Look closer', 'Turn it to the dark', 'Hold it to your ear'][f.state.n % 5] },
  sound: {
    day: (s) => { s.noise({ band: 700, to: 1500, q: 1.4, for: 2.6, loud: 0.16, rise: 1.2 }); [523, 659, 587, 440].forEach((p, k) => s.ring(p, { at: k * 0.6, for: 1.6, loud: 0.13 })); s.tick({ loud: 0.4, pitch: 2600 }); },
    sea: (s) => { for (let k = 0; k < 3; k += 1) s.noise({ band: 420 + 90 * k, to: 1400, q: 0.7, at: k * 1.3, for: 1.5, loud: 0.24, rise: 0.8 }); for (const t of [0.7, 1.05, 2.4]) s.tone({ pitch: 1500, to: 1050, at: t, for: 0.22, loud: 0.07 }); },
    storm: (s) => { s.noise({ band: 240, to: 90, q: 0.7, for: 2.4, loud: 0.5, rise: 0.05 }); s.noise({ band: 3200, q: 0.5, for: 3, loud: 0.09, rise: 0.8 }); s.thud({ at: 0.85, loud: 0.5, pitch: 60 }); s.noise({ band: 160, to: 70, q: 0.8, at: 0.85, for: 1.8, loud: 0.4 }); },
    lamp: (s) => { for (let k = 0; k < 3; k += 1) { s.tick({ at: 0.7 + k * 0.42, loud: 0.3, pitch: 2100 }); s.tone({ pitch: 1319, at: 0.7 + k * 0.42, for: 0.16, loud: 0.13 }); } },
    home: (s) => { [523, 784, 698, 659].forEach((p, k) => s.ring(p, { at: k * 0.36, for: 2.2, loud: 0.17 })); s.tone({ pitch: 131, for: 2.6, loud: 0.22, rise: 0.8 }); },
  },
  make(f) {
    f.put(turned([[0.0078, 0.0004], [0.0086, 0], [0.0094, 0.0006], [0.0096, 0.0018], [0.009, 0.0028], [0.008, 0.003], [0.0074, 0.002]], { sides: 60 }), brass(f, { worn: 0.6 }));
    const u = { uTurn: { value: 0 }, uDay: { value: 0.1 }, uCloud: { value: 0.62 }, uStorm: { value: 0 }, uHello: { value: 0 } };
    const ball = f.put(new THREE.SphereGeometry(R, 84, 56), own(f, `
      vec3 n = normalize(vOwn), v = normalize(eyeOwn - vOwn);
      float nv = clamp(dot(n, v), 0.0, 1.0);
      float ct = cos(uTurn), st = sin(uTurn);
      vec3 q = vec3(ct * n.x + st * n.z, n.y, ct * n.z - st * n.x);
      float land = fb3(q * 2.3 + 4.0);
      float coast = smoothstep(0.515, 0.54, land), pole = smoothstep(0.74, 0.86, abs(q.y) + 0.12 * (land - 0.5));
      vec3 sea = mix(vec3(0.02, 0.09, 0.3), vec3(0.05, 0.42, 0.56), smoothstep(0.42, 0.53, land));
      vec3 ground = mix(vec3(0.78, 0.68, 0.42), vec3(0.16, 0.42, 0.13), smoothstep(0.54, 0.6, land));
      ground = mix(ground, vec3(0.46, 0.36, 0.26), smoothstep(0.62, 0.72, land));
      vec3 c = mix(mix(sea, ground, coast), vec3(0.92, 0.95, 0.98), pole);
      vec3 w = vec3(q.x * cos(0.5 * q.y) , q.y * 1.7, q.z) * 3.1 + vec3(uTime * 0.05, 0.0, uTime * 0.03);
      float sky = fb3(w + 0.9 * fb3(w * 1.3));
      float cloud = smoothstep(0.66 - 0.32 * uCloud, 0.86 - 0.26 * uCloud, sky);
      vec3 sun = normalize(vec3(sin(uDay * 6.2832), 0.32, cos(uDay * 6.2832)));
      float lit = dot(n, sun), day = smoothstep(-0.16, 0.34, lit);
      vec3 half_ = normalize(sun + v);
      c += vec3(1.0, 0.94, 0.8) * pow(max(0.0, dot(n, half_)), 60.0) * (1.0 - coast) * (1.0 - cloud) * 0.55;
      c = mix(c, mix(vec3(0.95, 0.97, 1.0), vec3(0.3, 0.33, 0.4), uStorm * 0.8), cloud);
      vec3 night = vec3(0.004, 0.008, 0.026) + vec3(1.0, 0.66, 0.26) * coast * (1.0 - cloud) * smoothstep(0.62, 0.86, n31(q * 34.0)) * smoothstep(0.45, 0.7, n31(q * 7.0)) * 0.95;
      c = c * (0.07 + 1.02 * max(0.0, lit)) * day + night * (1.0 - day);
      c += vec3(0.95, 0.42, 0.16) * exp(-pow(lit * 6.5, 2.0)) * 0.13;
      // Lightning, under the cloud: a patch at a time.
      float when = floor(uTime * 9.0);
      vec3 at = normalize(v + 0.75 * (vec3(h21(vec2(when, 1.0)), h21(vec2(when, 2.0)), h21(vec2(when, 3.0))) - 0.5));
      c += vec3(0.7, 0.82, 1.0) * uStorm * step(0.55, h21(vec2(when, 9.0))) * exp(-dot(n - at, n - at) * 26.0) * (0.35 + 1.1 * cloud);
      vec3 lamp = normalize(v + vec3(0.12, -0.16, 0.0));
      float l = distance(n, lamp);
      c += vec3(1.0, 0.82, 0.46) * uHello * (1.6 * exp(-l * l * 1600.0) + 0.3 * exp(-l * l * 90.0));
      // Its air, and the glass over it with a window's light in it.
      c += vec3(0.24, 0.52, 1.0) * pow(1.0 - nv, 2.6) * (0.12 + 0.85 * day);
      vec3 r = reflect(-v, n);
      vec2 p = vec2(r.x + 0.55, r.y - 0.52);
      c += vec3(1.0, 0.95, 0.86) * smoothstep(0.17, 0.14, abs(p.x)) * smoothstep(0.2, 0.17, abs(p.y)) * smoothstep(0.01, 0.02, abs(p.x)) * 0.5;
      out_.rgb = c;`, { uniforms: u, head: `
      float n31(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 a = i.xy + i.z * vec2(37.0, 17.0), b = a + vec2(37.0, 17.0); return mix(mix(mix(h21(a), h21(a + vec2(1.0, 0.0)), f.x), mix(h21(a + vec2(0.0, 1.0)), h21(a + vec2(1.0)), f.x), f.y), mix(mix(h21(b), h21(b + vec2(1.0, 0.0)), f.x), mix(h21(b + vec2(0.0, 1.0)), h21(b + vec2(1.0)), f.x), f.y), f.z); }
      float fb3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n31(p); p = p * 2.03 + 11.3; a *= 0.5; } return s; }` }), [0, R + 0.0016, 0]);
    f.part('world', ball, 0.003);
    const air = f.halo('#5A9CFF', 0.04);
    air.position.set(0, R + 0.0016, -0.002);
    f.body.add(air);
    f.own = { u, air, pace: 0.05, want: { cloud: 0.62, storm: 0, day: null } };
    f.state.n = 0;
  },
  work(f) {
    const { own: o, state } = f;
    if (state.busy) return;
    const n = state.n % 5;
    state.n += 1;
    state.busy = true;
    f.after(1.2, () => { state.busy = false; });
    f.say(['day', 'sea', 'storm', 'lamp', 'home'][n]);
    const from = o.u.uDay.value;
    if (n === 0) { f.run('day', 3, (p) => { o.u.uDay.value = from + p; o.u.uTurn.value += f.dt * 3.4 * Math.sin(p * Math.PI); }); state.says = 'A day has gone by. Theirs, not yours'; }
    if (n === 1) { const to = Math.floor(from) + 1.06; f.run('day', 1.6, (p) => { o.u.uDay.value = lerp(from, to, p); }); o.want.cloud = 0.12; state.says = 'The clouds have parted. There is a sea, and a beach, and nobody on it yet'; }
    if (n === 2) { o.want.cloud = 0.95; o.want.storm = 1; f.after(5, () => { o.want.storm = 0; }); state.says = 'Now you have done it. Put a coat on, down there'; }
    if (n === 3) {
      o.want.cloud = 0.3;
      o.want.storm = 0;
      const to = Math.floor(from) + 0.5;
      f.run('day', 0.8, (p) => { o.u.uDay.value = lerp(from, to, p); });
      f.after(0.7, () => f.run('lamp', 1.3, (p) => { o.u.uHello.value = p < 0.97 && (p * 3) % 1 < 0.55 ? 1 : 0; }, { ease: (p) => p, then: () => { o.u.uHello.value = 0; } }));
      state.says = 'Night, and somebody with a lamp. Three short. Hello';
    }
    if (n === 4) { const back = Math.floor(from) + 1.1; f.run('day', 2, (p) => { o.u.uDay.value = lerp(from, back, p); }); o.want.cloud = 0.5; state.says = 'It wants to go home. An orrery in the observatory has an empty claw'; }
  },
  every(f, dt) {
    const { own: o } = f;
    const ease = Math.min(1, dt * 1.6);
    o.u.uTurn.value += dt * o.pace;
    o.u.uCloud.value += (o.want.cloud - o.u.uCloud.value) * ease;
    o.u.uStorm.value += (o.want.storm - o.u.uStorm.value) * ease;
    o.air.set(0.16 + 0.05 * Math.sin(f.t * 1.4), 0.038);
  },
  left(f) { const { own: o, state } = f; f.stop('lamp'); o.u.uHello.value = 0; o.want.cloud = 0.62; o.want.storm = 0; state.busy = false; state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x, y - s * 0.02, s * 0.27);
    h.curve([[x - s * 0.22, y - s * 0.1], [x - s * 0.08, y - s * 0.17], [x - s * 0.02, y - s * 0.06], [x - s * 0.1, y + s * 0.06], [x - s * 0.2, y + s * 0.02], [x - s * 0.22, y - s * 0.1]]);
    h.curve([[x + s * 0.06, y + s * 0.02], [x + s * 0.18, y - s * 0.02], [x + s * 0.2, y + s * 0.1], [x + s * 0.09, y + s * 0.15], [x + s * 0.06, y + s * 0.02]]);
    h.curve([[x - s * 0.2, y + s * 0.25], [x, y + s * 0.32], [x + s * 0.2, y + s * 0.25]]);
    h.shade(x - s * 0.24, y + s * 0.08, s * 0.14, s * 0.12, 4);
  },
};
