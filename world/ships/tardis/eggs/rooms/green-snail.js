// A garden snail on the potting bench, on its way to the other end. Its shell has roundels. It really is going: come
// back in ten minutes and it has gone on. Touched, it draws in; knocked at, a light comes on behind the
// roundels and a very small door opens; wait, and one eye comes out, and then the other, and it goes on.
// Shown a sonic it takes itself for something faster.
import { THREE, TAU, hash, clamp, lerp, smooth, group, rope, join, heightTex, canvasTex, brass, own } from './bits.js';
import { sheet, bend } from '../kit.js';

const PACE = 0.00034;                                 // metres a second
const ROAD = 0.42;                                    // how much bench it takes before it turns round

export default {
  id: 'green-snail',
  name: 'A snail with more room in it than it needs',
  room: 'greenhouse',
  place: { at: [4.42, -3.6, 12.42], turn: Math.PI / 2 + 0.15 },
  light: { level: 1.4 },
  line: (f) => f.state.says ?? 'A snail. It has somewhere to be',
  hold: { face: [0.34, 0.75, 0], size: 0.078 },
  reach: [0.07, 0.05, 0.09],
  parts: { shell: (f) => (f.state.shy ? 'Knock' : 'Its shell. It looks bigger from the inside, I expect'), head: 'It is looking at you with one eye at a time', door: 'There is somebody in' },
  sound: {
    in_: (s) => { s.noise({ band: 520, to: 220, q: 2.4, for: 0.3, loud: 0.26, rise: 0.03 }); s.tone({ pitch: 420, to: 180, for: 0.2, loud: 0.16 }); },
    knock: (s) => { for (let k = 0; k < 3; k += 1) s.tick({ at: k * 0.17, loud: 0.4, pitch: 2300 }); },
    door: (s) => { s.tone({ wave: 'sawtooth', pitch: 620, to: 780, band: 1300, q: 9, for: 0.45, loud: 0.12, rise: 0.12 }); s.tone({ pitch: 98, for: 2, loud: 0.16, rise: 0.6 }); for (let k = 0; k < 3; k += 1) s.noise({ band: 320, to: 900, q: 3, at: 0.6 + k * 0.62, for: 0.52, loud: 0.13, rise: 0.36 }); },
    eye: (s, second) => { s.tone({ pitch: second ? 880 : 740, to: second ? 1320 : 1100, for: 0.16, loud: 0.2 }); s.tick({ at: 0.14, loud: 0.12, pitch: 2800 }); },
    rush: (s) => { s.tone({ wave: 'sawtooth', pitch: 220, to: 880, band: 1400, for: 0.9, loud: 0.2, rise: 0.3 }); s.noise({ band: 900, to: 3200, q: 1.2, for: 1, loud: 0.26, rise: 0.4 }); s.tone({ pitch: 1200, to: 300, at: 1.4, for: 0.5, loud: 0.12 }); },
  },
  make(f) {
    const crawl = group(f);
    // The shell: a tube that winds in on itself and rises, its uv running along the whorl; roundels let into it.
    const TURNS = 3.1;
    const SEG = 170, RING = 22;
    const centre = [0, 0.0168, -0.0032];
    const at = (t) => { const a = t * TURNS * TAU, k = Math.exp(-0.235 * t * TURNS * 2.55); return { a, r: 0.0122 * k, tube: 0.0078 * k, side: -0.0062 * (1 - k) }; };
    const position = [], uv = [], index = [];
    for (let i = 0; i <= SEG; i += 1) { const { a, r, tube, side } = at(i / SEG); const mouth = i < 6 ? 1 + 0.12 * (1 - i / 6) : 1; for (let j = 0; j <= RING; j += 1) { const b = (j / RING) * TAU; const q = r + Math.cos(b) * tube * mouth, s = Math.sin(b) * tube * 1.02 * mouth; position.push(side + s, centre[1] - Math.cos(a - 0.55) * q, centre[2] - Math.sin(a - 0.55) * q); uv.push(j / RING, (i / SEG) * TURNS); } }
    for (let i = 0; i < SEG; i += 1) for (let j = 0; j < RING; j += 1) { const a = i * (RING + 1) + j, b = a + RING + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    const whorl = new THREE.BufferGeometry();
    whorl.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    whorl.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    whorl.setIndex(index);
    whorl.computeVertexNormals();
    const paint = canvasTex(256, 1024, (pen, w, h) => { const g = pen.createLinearGradient(0, 0, w, 0); [['0', '#8A5A32'], ['0.2', '#D8A868'], ['0.5', '#F0D09A'], ['0.75', '#C88A4C'], ['1', '#8A5A32']].forEach(([a, c]) => g.addColorStop(+a, c)); pen.fillStyle = g; pen.fillRect(0, 0, w, h); for (let k = 0; k < 150; k += 1) { pen.strokeStyle = k % 3 ? 'rgba(90,46,18,0.3)' : 'rgba(255,240,205,0.35)'; pen.lineWidth = 1 + 3 * hash(k); const y = hash(k * 3) * h; pen.beginPath(); pen.moveTo(0, y); pen.bezierCurveTo(w * 0.3, y + 9, w * 0.7, y - 9, w, y + 3); pen.stroke(); } pen.fillStyle = 'rgba(74,34,14,0.55)'; pen.fillRect(w * 0.31, 0, w * 0.07, h); pen.fillRect(w * 0.6, 0, w * 0.045, h); });
    paint.wrapT = THREE.RepeatWrapping;
    const shell = group(f, [0, 0, 0], [0, 0, 0], crawl);
    const horn = f.finish({ map: paint, rough: 0.28, coat: 0.7, soft: 0.3, worn: 0.35, side: THREE.DoubleSide });
    f.put(whorl, horn, [0, 0, 0], [0, 0, 0], shell);
    // Roundels, seven to the outer whorl and smaller as it winds in: a brass ring and a lens in each.
    const lens = f.finish({ ink: '#D8B070', rough: 0.15, coat: 1, worn: 0, glow: '#FFB648', bright: 0.1 });
    const rings = [], lenses = [];
    for (let k = 0; k < 15; k += 1) { const t = 0.055 + (k / 15) ** 1.15 * 0.62; const { a, r, tube, side } = at(t); { const b = -1.22; const n = new THREE.Vector3(Math.sin(b), -Math.cos(a - 0.55) * Math.cos(b), -Math.sin(a - 0.55) * Math.cos(b)); const p = new THREE.Vector3(side + Math.sin(b) * tube, centre[1] - Math.cos(a - 0.55) * (r + Math.cos(b) * tube), centre[2] - Math.sin(a - 0.55) * (r + Math.cos(b) * tube)); const m = new THREE.Object3D(); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); m.updateMatrix(); rings.push([new THREE.TorusGeometry(tube * 0.3, tube * 0.05, 7, 20).applyMatrix4(m.matrix)]); lenses.push([new THREE.SphereGeometry(tube * 0.29, 16, 10).scale(1, 1, 0.3).applyMatrix4(m.matrix)]); } }
    f.put(join(rings), brass(f, { rough: 0.3 }), [0, 0, 0], [0, 0, 0], shell);
    f.put(join(lenses), lens, [0, 0, 0], [0, 0, 0], shell);
    f.part('shell', shell);
    // The door, in the mouth of the shell when it is in: planked, blue, with its own small lamp. It opens on light.
    const door = group(f, [0, 0.0071, 0.0044], [-0.55, 0, 0], shell);
    f.put(new THREE.CircleGeometry(0.0073, 36), own(f, 'float r = length(vUvs - 0.5) * 2.0; vec2 p = (vUvs - 0.5) * 2.0; float hall = smoothstep(0.95, 0.0, r); float arches = 0.7 + 0.3 * smoothstep(0.0, 0.12, abs(fract(r * 4.0 - uTime * 0.12) - 0.5) - 0.2); out_.rgb = mix(vec3(0.5, 0.18, 0.04), vec3(1.0, 0.8, 0.46), hall) * arches * uLit + vec3(0.02);', { uniforms: { uLit: { value: 0 } } }), [0, 0, -0.0004], [0, 0, 0], door);
    const hall = door.children[0].material.uniforms.uLit;
    const leaf = group(f, [-0.0072, 0, 0], [0, 0, 0], door);
    f.put(join([[new THREE.CylinderGeometry(0.0072, 0.0072, 0.0007, 36).rotateX(Math.PI / 2), [0.0072, 0, 0.0002]]]), f.finish({ rough: 0.5, coat: 0.4, worn: 0.4, dirt: '#C8A878', map: canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#1E4A9A'; pen.fillRect(0, 0, w, w); pen.fillStyle = 'rgba(8,18,50,0.7)'; for (let k = 1; k < 6; k += 1) pen.fillRect((k * w) / 6 - 2, 0, 4, w); pen.strokeStyle = 'rgba(180,210,250,0.35)'; pen.lineWidth = 3; for (let k = 0; k < 6; k += 1) pen.strokeRect((k * w) / 6 + 4, -5, w / 6 - 9, w + 10); }) }), [0, 0, 0], [0, 0, 0], leaf);
    f.put(join([[new THREE.SphereGeometry(0.0006, 12, 9), [0.0125, 0, 0.001]], [new THREE.TorusGeometry(0.0072, 0.0003, 6, 36), [0.0072, 0, 0.0004]]]), brass(f), [0, 0, 0], [0, 0, 0], leaf);
    f.part('door', door);
    door.visible = false;
    // The foot and head: one soft skin, bent again each frame as it goes; frilled at the hem.
    const wet = f.finish({ ink: '#A89478', rough: 0.24, coat: 0.9, soft: 0.8, worn: 0.15, dirt: '#5A4A3A', side: THREE.DoubleSide, height: heightTex(256, 256, (pen, w) => { for (let k = 0; k < 420; k += 1) { const g = pen.createRadialGradient(hash(k * 3) * w, hash(k * 7) * w, 0, hash(k * 3) * w, hash(k * 7) * w, 9); g.addColorStop(0, 'rgba(235,235,235,0.9)'); g.addColorStop(1, 'rgba(60,60,60,0)'); pen.fillStyle = g; pen.fillRect(hash(k * 3) * w - 9, hash(k * 7) * w - 9, 18, 18); } }), deep: 0.0007 });
    const A = 20, B = 40;
    const skin = f.put(sheet(() => [0, 0, 0], A, B), wet, [0, 0, 0], [0, 0, 0], crawl);
    f.part('head', skin);
    const stalks = [-1, 1].map((s) => { const g = group(f, [0, 0, 0], [0, 0, 0], crawl); const inner = group(f, [0, 0, 0], [0, 0, 0], g); f.put(join([[rope([[0, 0, 0], [0, 0.0042, 0.0004], [0, 0.0082, 0.001]], (u) => 0.00085 - 0.00035 * u, { segs: 12, sides: 10 })], [new THREE.SphereGeometry(0.00092, 14, 10), [0, 0.0086, 0.0011]]]), wet, [0, 0, 0], [0, 0, 0], inner); f.put(new THREE.SphereGeometry(0.00052, 12, 9), f.finish({ ink: '#0E0A0A', rough: 0.04, coat: 1, worn: 0 }), [0, 0.0089, 0.0017], [0, 0, 0], inner); f.part('head', g, 0.002); return { g, inner, s, out: 1 }; });
    const feelers = [-1, 1].map((s) => { const m = f.put(rope([[0, 0, 0], [0, -0.0004, 0.0018], [0, -0.0012, 0.0032]], (u) => 0.0006 - 0.0002 * u, { segs: 7, sides: 8 }), wet, [0, 0, 0], [0, 0, 0], crawl); m.userData.s = s; return m; });
    // Its road, silver behind it.
    const trail = f.put(new THREE.PlaneGeometry(0.011, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), own(f, 'float e = smoothstep(0.0, 0.25, vUvs.x) * smoothstep(1.0, 0.75, vUvs.x); float g = n21(vec2(vUvs.x * 9.0, vUvs.y * 60.0)); vec3 v = normalize(eyeOwn - vOwn); float s = pow(1.0 - abs(v.y), 2.0); out_ = vec4(vec3(0.75, 0.85, 0.95) * (0.25 + 0.75 * g), e * (0.1 + 0.55 * s) * smoothstep(0.0, 0.35, 1.0 - vUvs.y) * step(0.45, g + 0.2));', { uniforms: {}, add: true }), [0, 0.0006, 0], [0, Math.PI, 0]);
    trail.userData.unpointed = true;
    // On the bench somebody is at home: its windows are lit, and light the wood a little.
    const home = f.halo('#FFB648', 0.055);
    home.position.set(0, 0.018, 0);
    shell.add(home);
    f.own = { home, crawl, shell, door, leaf, hall, lens, skin, stalks, feelers, trail, A, B, out: 1, long: 1, at: 0 };
    f.state.shy = 0;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (!state.shy) {
      state.shy = 1;
      f.say('in_');
      const from = o.out;
      f.run('in', 0.42, (p) => { o.out = lerp(from, 0, p); });
      f.after(0.4, () => { o.door.visible = true; });
      state.says = 'It has gone in. Knock';
      state.since = f.t;
      return;
    }
    if (part === 'door' && state.shy === 2) { state.says = 'It goes back a long way. There is a coat on a peg'; f.say('knock'); state.since = f.t; return; }
    state.busy = true;
    state.shy = 2;
    f.say('knock');
    f.after(0.9, () => { f.say('door'); f.run('lit', 1.4, (p) => { o.lamp = p; }); f.spring('door', 1, (v) => { o.leaf.rotation.y = -2.1 * v; }, { from: 0, stiff: 40, damp: 9 }); state.says = 'Somebody has put a light on'; });
    f.after(3.4, () => { state.busy = false; state.since = f.t; });
  },
  sonic(f, part) {
    const { own: o, state } = f;
    if (state.shy) { f.spec.work(f, part); return; }
    if (state.busy) return;
    state.busy = true;
    f.say('rush');
    state.says = 'It has been told it can do faster than light, and it believes it';
    f.run('rush', 2, (p) => { o.rush = Math.sin(p * Math.PI) ** 0.6; }, { then: () => { o.rush = 0; state.busy = false; state.says = 'Three inches. It is very pleased'; state.gone = (state.gone ?? 0) + 0.075; } });
  },
  every(f, dt) {
    const { own: o, state } = f;
    // Left alone, it comes out by itself, an eye at a time.
    if (state.shy && !state.busy && f.t - state.since > 5) {
      state.busy = true;
      f.spring('door', 0, (v) => { o.leaf.rotation.y = -2.1 * Math.max(0, v); }, { stiff: 70, damp: 15 });
      f.run('lit', 0.6, (p) => { o.lamp = Math.min(o.lamp ?? 0, 1 - p); });
      f.after(0.7, () => { o.door.visible = false; o.stalks.forEach((s) => { s.out = 0; }); f.run('in', 1.8, (p) => { o.out = p; }); });
      f.after(1.9, () => { f.say('eye', false); f.run('eyeA', 0.6, (p) => { o.stalks[0].out = p; }); state.says = 'One eye'; });
      f.after(3.1, () => { f.say('eye', true); f.run('eyeB', 0.6, (p) => { o.stalks[1].out = p; }); state.says = 'And the other. Good. It thought you had gone'; });
      f.after(4, () => { state.shy = 0; state.busy = false; });
    }
    // It goes on, whether it is watched or not: out along the bench and back.
    if (state.begun === undefined) state.begun = f.t;
    const going = !f.held && !state.shy ? 1 : 0;
    state.gone = (state.gone ?? 0) + (f.k > 0 ? 0 : dt * PACE * going);
    if (state.seen !== undefined && f.t - state.seen > 1 && !state.shy) state.gone += (f.t - state.seen) * PACE;
    state.seen = f.t;
    const lap = state.gone % (2 * ROAD), z = lap < ROAD ? lap : 2 * ROAD - lap;
    const turned = smooth(clamp((lap - ROAD + 0.012) / 0.024)) * smooth(clamp((2 * ROAD - lap) / 0.012));
    const lie = 1 - f.k;
    o.crawl.position.set(0, 0, z * lie);
    o.crawl.rotation.y = Math.PI * turned * lie;
    f.proxy.position.set(0, 0.018, z);
    if (f.dark) { f.dark.position.z = (o.dz ??= f.dark.position.z) + z; }
    o.trail.visible = lie > 0.5;
    o.trail.position.z = z - 0.012 * (turned < 0.5 ? 1 : -1);
    o.trail.rotation.y = turned < 0.5 ? Math.PI : 0;
    o.trail.scale.z = Math.max(0.001, Math.min(0.2, turned < 0.5 ? z : ROAD - z));
    // The skin: drawn along itself in slow waves, long when it goes and longer when it hurries.
    const { out } = o, rush = o.rush ?? 0;
    const breathe = 1 + 0.05 * Math.sin(f.t * 1.3), stretch = breathe * (1 + 0.42 * rush);
    const from = -0.0255 * (0.25 + 0.75 * out) * stretch, to = 0.0305 * (0.12 + 0.88 * out) * stretch;
    const nod = 0.0014 * Math.sin(f.t * 0.9);
    const path = (v) => { const zz = lerp(from, to, v); const head = smooth(clamp((v - 0.66) / 0.34)) * out; return [zz, head * (0.0098 + nod) - 0.0022 * smooth(clamp((v - 0.93) / 0.07)) * out]; };
    bend(o.skin.geometry, (u, v) => {
      const [zz, up] = path(v);
      const a = (u - 0.5) * TAU;
      const tail = Math.min(1, v / 0.3), nose = v > 0.94 ? Math.sqrt(Math.max(0, 1 - ((v - 0.94) / 0.0605) ** 2)) : 1;
      const wide = (0.0066 * tail ** 0.8 * (v > 0.7 ? 1 - 0.42 * smooth((v - 0.7) / 0.3) : 1) + 0.0004) * nose;
      const high = (0.0052 * tail * (v > 0.6 ? 1 - 0.2 * smooth((v - 0.6) / 0.4) : 1) + 0.0004) * nose;
      const s = Math.sin(a), c = Math.cos(a);
      const hem = c < -0.2 ? 1 + 0.22 * (1 - up * 90) * (0.75 + 0.25 * Math.sin(v * 44 - f.t * 3)) : 1;
      return [s * wide * Math.max(1, hem), up + Math.max(0.0002, high * 0.42 + c * high * (c < 0 ? 0.42 : 1)), zz];
    }, o.A, o.B);
    const [hz, hy] = path(0.93);
    o.stalks.forEach(({ g, inner, s, out: q }) => { const seen = Math.min(out, q); g.position.set(s * 0.0022, hy + 0.0052, hz); g.rotation.set(0.25 + 0.2 * Math.sin(f.t * 0.8 + s) + clamp(-f.eye.y * 0.0), 0, -s * (0.34 + 0.12 * Math.sin(f.t * 1.1 + s * 2))); inner.scale.set(0.7 + 0.3 * seen, Math.max(0.02, seen * (1 + 0.06 * Math.sin(f.t * 1.7 + s))), 0.7 + 0.3 * seen); g.visible = seen > 0.05; });
    o.feelers.forEach((m) => { m.position.set(m.userData.s * 0.0013, hy + 0.0018, hz + 0.0022); m.rotation.set(0.12 * Math.sin(f.t * 3 + m.userData.s), m.userData.s * 0.35, 0); m.visible = out > 0.6; });
    o.shell.rotation.set(-0.1 * rush + 0.02 * Math.sin(f.t * 1.3), 0, 0.03 * Math.sin(f.t * 0.7));
    o.shell.position.set(0, 0.0035 * out, 0.0012 * Math.sin(f.t * 1.3) - 0.003 * rush);
    o.hall.value = o.lamp ?? 0;
    o.lens.uniforms.uGlow.value.set('#FFB648').multiplyScalar(0.1 + 1.1 * (o.lamp ?? 0) + 0.8 * rush + 0.04 * Math.sin(f.t * 1.6) + 0.9 * lie);
    o.home.set((0.26 + 0.05 * Math.sin(f.t * 1.6)) * lie);
  },
  left(f) { const { own: o, state } = f; if (state.shy) { for (const n of [...f.tracks.keys()]) if (n.startsWith('after-')) f.forget(n); state.busy = false; state.since = f.t - 4; } if (state.busy && !state.shy) { f.stop('rush'); o.rush = 0; state.busy = false; } state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x - s * 0.06, y - s * 0.02, s * 0.21);
    h.curve(Array.from({ length: 20 }, (_, k) => { const a = 0.6 + k * 0.55, r = s * 0.2 * (1 - k / 21); return [x - s * 0.06 + Math.cos(a) * r, y - s * 0.02 + Math.sin(a) * r]; }));
    h.curve([[x - s * 0.38, y + s * 0.2], [x - s * 0.1, y + s * 0.18], [x + s * 0.16, y + s * 0.17], [x + s * 0.24, y - s * 0.02], [x + s * 0.32, y - s * 0.04], [x + s * 0.34, y + s * 0.06], [x + s * 0.28, y + s * 0.21], [x - s * 0.38, y + s * 0.2]]);
    for (const k of [0, 1]) { h.line([x + s * (0.27 + k * 0.05), y - s * 0.04], [x + s * (0.29 + k * 0.1), y - s * 0.2]); h.loop(x + s * (0.29 + k * 0.1), y - s * 0.22, s * 0.018); }
    for (let k = 0; k < 6; k += 1) h.loop(x - s * 0.06 + Math.cos(k * 1.05) * s * 0.165, y - s * 0.02 + Math.sin(k * 1.05) * s * 0.165, s * 0.022, s * 0.022, 0, 1);
  },
};
