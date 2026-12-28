// A wall telephone taken down and laid on its back. The severed line rings anyway.
// The receiver investigates the wires, the transmitter dials back, and a question
// crackles out of the broken end.
import { THREE, mat, metals, stuffs, lathe, block, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, tiled, disc, bar, crew, hash, mix, ease, back, bounce, bump, clamp, TAU } from './craft.js';

const REST = 0.044;
const LEAN = -0.13;
const END = [0.134, 0.0045, 0.124];
const angle = (n) => (60 + 30 * ((n + 9) % 10)) * Math.PI / 180;
const travel = (n) => angle(n) - 15 * Math.PI / 180;

// Brown cotton, plaited, with a gold thread in it.
const plait = () => mat('#997C64', { rough: 0.85, shine: 0.42, map: tiled(canvasTex(64, 64, (pen, w, h) => {
  pen.fillStyle = '#24120A';
  pen.fillRect(0, 0, w, h);
  for (let j = 0; j < 8; j += 1) for (let i = 0; i < 4; i += 1) {
    pen.save();
    pen.translate((i + (j % 2) * 0.5 + 0.25) * 16, j * 8 + 4);
    pen.rotate(j % 2 ? 0.6 : -0.6);
    pen.fillStyle = (i + j) % 5 === 0 ? '#B98A48' : j % 2 ? '#6E4024' : '#573019';
    pen.beginPath();
    pen.ellipse(0, 0, 8, 3.1, 0, 0, TAU);
    pen.fill();
    pen.restore();
  }
})) });
const pierced = () => canvasTex(128, 128, (pen, w) => {
  pen.fillStyle = '#111215';
  pen.fillRect(0, 0, w, w);
  pen.fillStyle = '#000000';
  for (const [n, r] of [[1, 0], [6, 0.13], [12, 0.26]]) for (let k = 0; k < n; k += 1) disc(pen, w / 2 + Math.cos((k / n) * TAU) * r * w, w / 2 + Math.sin((k / n) * TAU) * r * w, 5.4);
});

// Upright, centred on the backboard, +z facing the caller. Only the loose set
// carries the broken line, so the same mechanism can hang inside a cupboard.
export function wallTelephone(parent) {
  const phone = group(parent);
  const still = crew(phone);
  const walnut = stuffs.walnut().clone();
  walnut.color.set('#533F37');
  walnut.roughnessMap = null;
  walnut.roughness = 0.64;
  walnut.envMapIntensity = 0.24;
  walnut.normalScale.set(0.4, 0.4);
  const edge = stuffs.ebony();
  const black = mat('#0A0B0D', { rough: 0.32, shine: 0.48 });
  const brass = mat('#947043', { rough: 0.39, metal: 0.91, shine: 0.54 });
  const bronze = mat('#826435', { rough: 0.33, metal: 0.9, shine: 0.64 });
  const nickel = mat('#5A646C', { rough: 0.29, metal: 0.94, shine: 0.62 });
  const cotton = plait();
  const front = [Math.PI / 2, 0, 0];

  // The case is a hinged door on a broad, stepped board. The top is left clear for the bells.
  still.put(walnut, block(0.238, 0.292, 0.016, 0.004), [0, 0, 0.008]);
  still.put(edge, block(0.229, 0.283, 0.009, 0.003), [0, 0, 0.018]);
  still.put(walnut, block(0.219, 0.274, 0.008, 0.002), [0, 0, 0.024]);
  still.put(walnut, block(0.174, 0.204, 0.048, 0.004), [0.009, -0.029, 0.05]);
  still.put(edge, block(0.18, 0.211, 0.008, 0.002), [0.009, -0.029, 0.075]);
  still.put(walnut, block(0.176, 0.206, 0.012, 0.003), [0.009, -0.029, 0.084]);
  for (const x of [-0.109, 0.109]) for (const y of [-0.137, 0.137]) {
    still.put(bronze, lathe([[0.0038, 0], [0.0033, 0.0016], [0, 0.002]], 14, 1), [x, y, 0.022], front);
    still.put(black, block(0.005, 0.0007, 0.0004, 0.0001), [x, y, 0.024], [0, 0, x * 7 + y * 4]);
  }
  for (const y of [-0.09, 0.036]) {
    still.put(bronze, block(0.005, 0.035, 0.022, 0.001), [0.097, y, 0.072]);
    still.put(brass, new THREE.CylinderGeometry(0.0026, 0.0026, 0.037, 12), [0.099, y, 0.079]);
  }

  // The bells lean out over the top of the cabinet. Each has a lip and a screw
  // through the crown. Their mounts run back to the board behind them.
  for (const x of [-0.03, 0.05]) {
    const gong = (metal, profile) => still.put(metal, lathe(profile, 36, 2), [x, 0.094, 0.065], [0.75, 0, 0]);
    still.put(bronze, block(0.011, 0.022, 0.045, 0.002), [x, 0.099, 0.047]);
    gong(black, [[0, 0.001], [0.031, 0.001], [0.031, 0.004]]);
    gong(bronze, [[0.027, 0], [0.032, 0, 1], [0.033, 0.003], [0.031, 0.014], [0.025, 0.023], [0.014, 0.029], [0, 0.03]]);
    gong(brass, [[0.032, 0.001], [0.0334, 0.002], [0.033, 0.003]]);
    gong(brass, [[0.006, 0.029], [0.006, 0.032], [0.004, 0.034], [0, 0.035]]);
  }
  const striker = group(phone, [0.01, 0.074, 0.071]);
  put(striker, new THREE.CylinderGeometry(0.0012, 0.0012, 0.026, 8), nickel, [0, 0.013, 0]);
  put(striker, new THREE.SphereGeometry(0.0046, 12, 8), brass, [0, 0.026, 0]);

  // The transmitter's knurled locking ring turns with the pulses of the exchange.
  const mouth = [0.007, 0.015, 0.09];
  still.put(nickel, lathe([[0.034, 0], [0.034, 0.002], [0.032, 0.004], [0.029, 0.005]], 48, 1), mouth, front);
  still.put(black, lathe([[0.031, 0.002], [0.029, 0.007], [0.022, 0.011], [0.018, 0.016], [0.016, 0.021], [0.017, 0.026], [0.018, 0.028], [0.016, 0.03], [0.014, 0.029], [0.009, 0.021], [0.006, 0.019]], 44, 2), mouth, front);
  const wheel = group(phone, mouth);
  const collar = crew(wheel);
  for (let k = 0; k < 24; k += 1) {
    const a = k * TAU / 24;
    collar.put(k === 0 ? brass : black, block(0.002, 0.004, 0.003, 0.0006), [0.029 * Math.sin(a), 0.029 * Math.cos(a), 0.006], [0, 0, -a]);
  }
  collar.done();
  const gauze = mat('#746A5A', { rough: 0.85, shine: 0.06, map: pierced() });
  still.put(gauze, new THREE.CircleGeometry(0.009, 24), [mouth[0], mouth[1], 0.11]);
  for (const x of [-0.022, 0.036]) {
    still.put(black, lathe([[0.012, 0], [0.011, 0.004], [0.007, 0.007], [0.008, 0.01], [0, 0.011]], 24, 1), [x, -0.097, 0.09], front);
    still.put(bronze, new THREE.CylinderGeometry(0.004, 0.004, 0.002, 12), [x, -0.097, 0.101], front);
  }
  still.done();

  // Switch hook and the separate, tapering receiver. The cord leaves its narrow end.
  const hook = group(phone, [-0.074, 0.061, 0.065]);
  const fork = crew(hook);
  for (const z of [-1, 1]) fork.put(brass, bar([[0, 0, 0], [-0.015, 0, z * 0.014], [-0.036, 0, z * 0.016], [-0.046, 0.006, z * 0.014]], 0.0032, 12, 8));
  fork.done();
  const hand = group(phone, [-0.105, REST, 0.065], [0, 0, LEAN]);
  const grip = crew(hand);
  grip.put(black, lathe([[0, -0.061], [0.006, -0.061], [0.009, -0.051], [0.008, -0.04], [0.011, 0.025], [0.017, 0.046], [0.022, 0.054], [0.019, 0.056], [0, 0.054]], 32, 2));
  grip.put(nickel, lathe([[0.009, -0.043], [0.011, -0.041], [0.014, 0.012], [0.015, 0.018], [0.018, 0.021], [0.018, 0.025], [0.016, 0.027]], 36, 1));
  grip.put(nickel, lathe([[0.015, 0.025], [0.018, 0.03], [0.02, 0.045], [0.022, 0.048], [0.021, 0.049]], 36, 2));
  grip.put(gauze, new THREE.CircleGeometry(0.014, 28), [0, 0.056, 0], [-Math.PI / 2, 0, 0]);
  for (const [y, r] of [[-0.048, 0.009], [0.023, 0.018], [0.052, 0.022]]) grip.put(bronze, new THREE.TorusGeometry(r, 0.0012, 6, 28), [0, y, 0], front);
  grip.done();

  const tie = new THREE.Vector3();
  const anchor = () => tie.set(0, -0.06, 0).applyEuler(hand.rotation).add(hand.position);
  const hang = (start) => {
    const points = [start.toArray()];
    for (let i = 0; i <= 72; i += 1) {
      const t = i / 72;
      const a = TAU * 8 * t;
      const radius = 0.009 * Math.min(1, t * 10, (1 - t) * 10);
      points.push([mix(start.x, -0.108, t) + radius * Math.sin(a), mix(start.y - 0.006, -0.135, t), mix(start.z, 0.047, t) + radius * Math.cos(a)]);
    }
    points.push([-0.1, -0.142, 0.045], [-0.084, -0.132, 0.045], [-0.074, -0.117, 0.045]);
    return bar(points, 0.0026, 128, 7, { strands: 3, twist: 90 });
  };
  // Stretch the existing turns from the moving socket down to the fixed return.
  const atRest = anchor().clone();
  const lead = put(phone, hang(atRest), cotton);
  lead.frustumCulled = false;
  const cord = lead.geometry.attributes.position;
  const rest = cord.array.slice();
  const offset = new THREE.Vector3();
  const previous = new THREE.Vector3();
  const follow = () => {
    offset.subVectors(anchor(), atRest);
    if (offset.distanceToSquared(previous) < 1e-10) return;
    previous.copy(offset);
    for (let i = 0; i < cord.count; i += 1) {
      const j = i * 3;
      const weight = clamp((rest[j + 1] + 0.135) / (atRest.y + 0.135 - 0.006)) * clamp((0.96 - i / cord.count) / 0.06);
      cord.setXYZ(i, rest[j] + weight * offset.x, rest[j + 1] + weight * offset.y, rest[j + 2] + weight * offset.z);
    }
    cord.needsUpdate = true;
    lead.geometry.computeVertexNormals();
  };
  return { phone, hand, hook, striker, wheel, follow, cotton };
}

// The question mark, drawn from its foot up and round, u 0 to 1; its dot is laid apart.
const HOOK = new THREE.CatmullRomCurve3([[0, 0.017], [0, 0.024], [0.004, 0.0305], [0.0105, 0.037], [0.0125, 0.045], [0.0085, 0.0525], [0, 0.0555], [-0.0085, 0.0525], [-0.012, 0.0455]].map(([x, y]) => new THREE.Vector3(x, y, 0)));

export default {
  id: 'telephone',
  line: 'Connected to nothing. Expecting a call',
  build() {
    const rootGroup = new THREE.Group();
    const g = group(rootGroup);
    const shadow = shade(rootGroup, 0.119, 0.15, 0.86);
    // On the floor the backboard lies flat. In the hand it sits upright.
    const { phone, hand, hook, striker, wheel, follow, cotton } = wallTelephone(g);
    phone.rotation.x = -Math.PI / 2;
    const eye = new THREE.Vector3();
    const inverse = new THREE.Quaternion();
    // The broken line emerges from behind the board.
    put(g, bar([[0.109, 0.012, -0.08], [0.128, 0.006, -0.093], [0.157, 0.0034, -0.084], [0.166, 0.0034, -0.044], [0.149, 0.0034, 0.014], [0.133, 0.0034, 0.06], END], 0.0031, 44, 6, { strands: 3, twist: 90 }), cotton);
    const ends = group(g, END, [0, 0.24, 0]);
    const wires = crew(ends);
    wires.put(mat('#B98B4A', { rough: 0.8 }), lathe([[0.0034, -0.004], [0.0039, -0.003], [0.0034, -0.002], [0.0039, -0.001], [0.0034, 0], [0.0039, 0.001], [0.0034, 0.002], [0.002, 0.003]], 16, 1).rotateX(Math.PI / 2), [0, 0, 0]);
    const tips = [];
    [['#A8261E', -0.011, 0.005], ['#E8DCC0', 0.001, 0.0125], ['#2F6B3C', 0.012, 0.0035]].forEach(([ink, x, y], k) => {
      const [mid, tip] = [[x * 0.62, y * 0.55, 0.0135], [x, y, 0.021 - 0.003 * (k % 2)]];
      wires.put(mat(ink, { rough: 0.45 }), bar([[x * 0.08, 0, 0], [x * 0.25, y * 0.16, 0.006], mid], 0.00125, 6, 8), [0, 0, 0]);
      for (let s = 0; s < 3; s += 1) wires.put(metals.copper(), bar([mid, [mix(mid[0], tip[0], 0.5), mix(mid[1], tip[1], 0.6), mix(mid[2], tip[2], 0.5)], [tip[0] + (s - 1) * 0.0016, tip[1] + 0.001 * hash(k * 3 + s), tip[2]]], 0.0004, 3, 4), [0, 0, 0]);
      tips.push(new THREE.Vector3(...tip).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.24).add(ends.position));
    });
    wires.done();

    // The static: motes along the mark, a crackling thread between them, and its light on the floor.
    const N = 74;
    const HOOKED = 52;
    const sparks = motes(g, N, '#9FD4FF');
    const thread = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(HOOKED * 3), 3)), new THREE.LineBasicMaterial({ color: '#E4F4FF', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    thread.frustumCulled = false;
    thread.raycast = () => {};
    g.add(thread);
    const glow = halo(g, '#5FA8FF', 0.13, [END[0], 0.045, END[2] + 0.02], 0);
    const root = halo(g, '#A8DCFF', 0.03, tips[1].toArray(), 0);
    const along = HOOK.getSpacedPoints(HOOKED - 1);

    const play = clockwork();
    const bell = clockwork();
    const state = { count: 0, rung: null, called: null, ringing: 0, spell: -1, turn: 0, up: 0, nod: 0, look: 0, face: 0, voice: 0, wires: 0, next: 5 };
    const sway = spring(0, 15, 0.2);
    const press = spring(0, 26, 0.35);
    // The bell in it: two gongs, a hammer between them.
    const burst = () => {
      for (let k = 0; k < 10; k += 1) { const f = k % 2 ? 1390 : 1130; sounds.tone(f, { at: k * 0.042, len: 0.5, level: 0.022, attack: 0.002 }); sounds.tone(f * 2.76, { at: k * 0.042, len: 0.16, level: 0.009, attack: 0.002 }); }
      bell.go(0.44, (p) => { state.ringing = p < 1 ? 1 : 0; if (p === 1) sway.push(0.5); });
    };
    const ring = () => { for (const at of [0, 0.62, 2.1, 2.72]) bell.at(at, burst); };
    const lift = (high, wait = 0) => {
      play.go(0.95, (p) => { state.up = p < 0.16 ? -0.0014 * bump(p / 0.16) : high * back(clamp((p - 0.16) / 0.84)); }, wait);
      play.at(wait + 0.17, () => { press.to = 1; sounds.click(0, 0.06, 2300); sounds.struck(1130, { level: 0.014, len: 0.7 }); sounds.air(500, { to: 1100, len: 0.3, level: 0.018 }); });
    };
    const lay = (high, wait) => {
      play.go(0.8, (p) => { state.up = high * (1 - p * p * (3 - 2 * p)) + 0.004 * bump(clamp((p - 0.85) / 0.15)); }, wait);
      play.at(wait + 0.8, () => { press.to = 0; sway.push(0.9); sounds.struck(330, { of: 'wood', level: 0.09, len: 0.9 }); sounds.click(0.03, 0.05, 2000); sounds.struck(1130, { at: 0.03, level: 0.018, len: 1 }); });
    };
    // One figure: drawn round to the stop, let go, and home at the pace of its governor.
    const figure = (n, wait) => {
      const far = travel(n);
      const [pull, home] = [0.28 + far * 0.1, 0.12 + far / 5.4];
      const pulses = n || 10;
      play.go(pull, (p) => { state.turn = -far * ease(p); }, wait);
      play.at(wait, () => { sounds.ratchet(Math.round(4 + far * 3), pull / (5 + far * 3), { level: 0.018, f: 1900 }); sounds.click(pull, 0.055, 1500); });
      play.go(home, (p) => { state.turn = -far * (1 - p); }, wait + pull + 0.09);
      play.at(wait + pull + 0.09, () => {
        sounds.air(1500, { to: 1750, len: home, level: 0.022, q: 4, attack: 0.03 });
        sounds.tone(148, { to: 156, len: home, level: 0.012, wave: 'triangle' });
        for (let k = 0; k < pulses; k += 1) sounds.click(0.1 + (k * (home - 0.14)) / pulses, 0.04, 2700);
        sounds.struck(620, { of: 'wood', at: home, level: 0.05, len: 0.6 });
      });
      return wait + pull + 0.09 + home + 0.16;
    };
    const voice = () => {
      // A far voice down a bad line: a question, a pause, the question again, slower.
      const say = [[0, 300, 330], [0.17, 360, 310], [0.34, 290, 280], [0.56, 330, 470], [1.25, 300, 320], [1.47, 370, 300], [1.75, 280, 270], [2.05, 320, 520]];
      sounds.air(2100, { len: 2.9, level: 0.011, q: 0.6, attack: 0.3 });
      say.forEach(([at, f, to], k) => {
        const len = k % 4 === 3 ? 0.36 : 0.15;
        sounds.tone(f, { at, to, len, level: 0.05, wave: 'sawtooth', band: 1150, q: 5, attack: 0.03, vib: [6, 5] });
        play.go(len + 0.05, (p) => { state.voice = bump(p); }, at + 1.25);
      });
    };

    return {
      group: rootGroup,
      line: () => ['Connected to nothing. Expecting a call', 'It has a number in mind. Let it dial', 'The line has a question'][state.count % 3],
      click(part, ctx) {
        if (play.busy) return;
        bell.clear();
        state.ringing = 0;
        const n = state.count % 3;
        const lap = Math.floor(state.count / 3);
        state.count += 1;
        state.face = ctx.eye ? clamp(Math.atan2(ctx.eye.x, ctx.eye.z), -0.6, 0.6) : 0;
        if (n === 0) {
          lift(0.062);
          play.go(0.7, (p) => { state.nod = 0.34 * ease(p); }, 0.5);
          play.at(1.25, voice);
          // It follows its own cord round to the bare end, looks, and looks at the owner.
          play.go(0.75, (p) => { state.look = -0.62 * back(p); state.nod = mix(0.34, -0.36, ease(p)); }, 4.25);
          play.at(4.9, () => { state.wires = 1; sounds.air(4200, { len: 0.07, level: 0.03, q: 2 }); });
          play.go(0.5, (p) => { state.look = mix(-0.62, state.face * 0.6, ease(p)); state.nod = mix(-0.36, 0.26, back(p)); }, 5.75);
          play.at(5.8, () => { sounds.tone(392, { len: 0.16, level: 0.035, wave: 'triangle', attack: 0.03 }); sounds.tone(440, { at: 0.2, to: 587, len: 0.3, level: 0.035, wave: 'triangle', attack: 0.04 }); });
          play.go(0.7, (p) => { state.look = state.face * 0.6 * (1 - ease(p)); state.nod = 0.26 * (1 - ease(p)); }, 6.75);
          lay(0.062, 6.85);
        }
        if (n === 1) {
          lift(0.034);
          play.go(0.6, (p) => { state.nod = 0.2 * ease(p); }, 0.5);
          sounds.tone(33, { at: 0.5, len: 0.9, level: 0.05, wave: 'sawtooth', band: 420, attack: 0.05 });
          let at = 1.25;
          for (const f of [[9, 6, 3], [2, 0, 5], [1, 5, 3]][lap % 3]) at = figure(f, at);
          for (const [k, wait] of [[0, 0.5], [1, 1.1], [2, 2.7], [3, 3.3]]) {
            play.at(at + wait, () => { for (const f of [400, 450]) sounds.tone(f, { len: 0.42, level: 0.03, attack: 0.02 }); if (k === 0) ctx.tell?.('ring2', ctx.t); });
            play.go(0.42, (p) => { state.voice = bump(p) * 0.8; }, at + wait);
          }
          play.go(0.6, (p) => { state.nod = 0.2 * (1 - ease(p)); }, at + 4.1);
          lay(0.034, at + 4.2);
        }
        if (n === 2) {
          for (let k = 0; k < 16; k += 1) sounds.air(2600 + 3200 * hash(k), { at: 0.1 + k * 0.19 * (0.7 + 0.6 * hash(k * 3)), len: 0.02 + 0.05 * hash(k * 5), level: 0.03, q: 1.6 });
          sounds.tone(100, { at: 0.2, len: 3.6, level: 0.012, wave: 'sawtooth', band: 900, attack: 0.4 });
          sounds.tone(520, { at: 1.15, to: 500, len: 0.18, level: 0.03, wave: 'triangle', attack: 0.03 });
          sounds.tone(560, { at: 1.4, to: 880, len: 0.4, level: 0.035, wave: 'triangle', attack: 0.04 });
          sounds.struck(1760, { of: 'glass', at: 1.98, level: 0.03, len: 0.6 });
          play.go(4.6, (p) => { state.spell = p < 1 ? p * 4.6 : -1; });
          // The handset cranes to see.
          lift(0.02, 0.5);
          play.go(0.6, (p) => { state.nod = -0.2 * back(p); state.look = -0.22 * ease(p); }, 1.0);
          play.go(0.6, (p) => { state.nod = -0.2 * (1 - ease(p)); state.look = -0.22 * (1 - ease(p)); }, 4.1);
          lay(0.02, 4.2);
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        bell.tick(t);
        const near = ctx.eye ? ctx.eye.length() : 9;
        const rang = ctx.heard?.('ring');
        if (!play.busy && !bell.busy) {
          if (typeof rang === 'number' && rang !== state.rung && t - rang < 20) { state.rung = rang; ring(); }
          else if (ctx.waiting && ctx.waiting !== state.called && near < 2) { state.called = ctx.waiting; ring(); ctx.say?.('It is for you'); }
        }
        if (!ctx.waiting) state.called = null;
        const shake = state.ringing * Math.sin(t * 150);
        const wob = sway.tick(dt) * 0.05;
        const hover = clamp(state.up / 0.03);
        const held = ctx.k ?? 0;
        g.rotation.set(held * 1.08, (1 - held) * 0.84, 0, 'YXZ');
        shadow.rotation.y = g.rotation.y;
        hand.position.set(-0.105 + shake * 0.0015, REST + state.up + state.ringing * 0.0012 * Math.abs(Math.sin(t * 95)) + hover * (0.0016 * Math.sin(t * 2.3) + 0.003 * state.voice), 0.065 + hover * 0.068);
        hand.rotation.set(hover * 0.1 * Math.sin(t * 1.7), state.look, LEAN + state.nod + (hover ? 0.05 * state.voice : 0) + wob * hover + shake * 0.02);
        hook.rotation.z = -0.18 * press.tick(dt);
        striker.rotation.z = shake * 0.2;
        phone.rotation.z = shake * 0.0022;
        wheel.rotation.z = state.turn;
        follow();
        // Now and then a spark at the bare ends, for no reason it can give; more under a sonic.
        if (t > state.next) { if (state.next > 5) state.wires = 0.7; state.next = t + 6 + 7 * hash(Math.floor(t)); }
        state.wires = Math.max(state.wires * Math.exp(-dt * 5), (ctx.buzz ?? 0) * 0.8);
        const s = state.spell;
        const on = s >= 0 ? ease(clamp(s / 0.15)) * (1 - ease(clamp((s - 3.9) / 0.6))) : 0;
        const flick = 0.72 + 0.28 * hash(Math.floor(t * 24));
        root.material.opacity = Math.max(state.wires, on * 0.55) * flick;
        glow.material.opacity = on * flick * 0.42;
        thread.material.opacity = on * flick;
        const line = thread.geometry.attributes.position;
        if (ctx.eye) eye.copy(ctx.eye).applyQuaternion(inverse.copy(g.quaternion).invert());
        const turn = ctx.eye ? Math.atan2(eye.x - END[0], eye.z - END[2] - 0.02) : 0;
        const [c, d] = [Math.cos(turn), Math.sin(turn)];
        // It leans back to face whoever stands over it.
        const lean = ctx.eye ? 0.75 * Math.atan2(Math.max(0, eye.y - 0.06), Math.hypot(eye.x - END[0], eye.z - END[2])) : 0;
        const [tall, off] = [Math.cos(lean), Math.sin(lean)];
        const from = tips[1];
        const beat = Math.floor(t * 20);
        for (let k = 0; k < HOOKED; k += 1) {
          const p = along[k];
          const born = 0.2 + (k / HOOKED) * 0.95;
          const grown = s < 0 ? 0 : back(clamp((s - born) / 0.28));
          const gone = ease(clamp((s - 3.7 - (1 - k / HOOKED) * 0.4) / 0.35));
          const j = 0.0009 * (hash(beat + k * 3.7) - 0.5) * 2;
          const open = grown * (1 - gone);
          const x = (p.x * 1.5 + j) * open;
          const h = (0.012 + p.y * 1.5 + 0.0008 * (hash(beat * 1.3 + k) - 0.5)) * open;
          const [px, py, pz] = [from.x + x * c - h * off * d, from.y + h * tall, from.z - x * d - h * off * c];
          line.setXYZ(k, px, py, pz);
          sparks.set(k, px, py, pz, 0.0062, s > born ? on * (0.55 + 0.45 * hash(beat + k)) : 0);
        }
        line.needsUpdate = true;
        // The dot arrives last, and lands.
        const fall = s < 0 ? 0 : clamp((s - 1.45) / 0.55);
        for (let k = HOOKED; k < N; k += 1) {
          const n = k - HOOKED;
          if (n < 8) {
            const a = (n / 8) * TAU;
            const h = 0.0215 + (1 - bounce(fall)) * 0.03 + Math.sin(a) * 0.0014;
            const x = Math.cos(a) * 0.0014;
            sparks.set(k, from.x + x * c - h * off * d, from.y + h * tall, from.z - x * d - h * off * c, 0.0068, fall > 0 ? on * flick : 0);
          } else {
            // Loose sparks off the wire ends.
            const life = (t * 1.9 + hash(n * 3)) % 1;
            const way = hash(n * 7 + Math.floor(t * 1.9 + hash(n * 3))) * TAU;
            const o = tips[n % 3];
            sparks.set(k, o.x + Math.cos(way) * life * 0.016, Math.max(0.001, o.y + 0.012 * life - 0.03 * life * life), o.z + Math.sin(way) * life * 0.016, 0.0024, Math.max(on, state.wires) * (1 - life));
          }
        }
        sparks.done();
      },
    };
  },
};
