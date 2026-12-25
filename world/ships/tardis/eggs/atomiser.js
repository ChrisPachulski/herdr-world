// A cut-glass scent atomiser on its mirror tray: violet scent, a gilt collar, a silk bulb in a gold net.
// The first click squeezes the bulb and the mist catches a rainbow. The second squeezes twice, and the
// mist hangs and draws a very thin, very pleased face. At the third she looks down at the tassel, up at
// the owner, mouths one word and is blown away. The flask is full again for the next round.
import { THREE, canvasTex, clamp, mix, ease, bump, out, clockwork, spring, sounds, metals, mat, glass, lathe, crew, group, put, shade, halo, motes, hash, TAU } from './craft.js';

const NOZZLE = [-0.017, 0.0885, 0.002];
const FULL = [1, 0.88, 0.74, 0.6];
const RAINBOW = ['#FF7A6E', '#FFC45E', '#8CF08A', '#6EC4FF', '#C08CFF'];

// Cut glass: every facet flat, with an edge of its own.
const facets = (points, sides) => {
  const cut = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides).toNonIndexed();
  cut.computeVertexNormals();
  return cut;
};
// Bruised silk under a net of gold thread, knotted where the threads cross.
const drawSilk = (pen, w, h) => {
  pen.fillStyle = '#8A3566';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) { pen.fillStyle = k % 2 ? 'rgba(255,190,225,0.07)' : 'rgba(40,0,30,0.1)'; pen.fillRect(hash(k) * w, 0, 1 + 5 * hash(k * 3), h); }
  for (const [ink, wide, off] of [['rgba(40,8,24,0.6)', 4, 1.5], ['#E8C070', 2.2, 0]]) {
    pen.strokeStyle = ink;
    pen.lineWidth = wide;
    for (let k = -8; k < 16; k += 1) for (const way of [-1, 1]) {
      pen.beginPath();
      pen.moveTo((k * w) / 8, off);
      pen.lineTo(((k + way * 4) * w) / 8, h + off);
      pen.stroke();
    }
  }
};
// The face: a skin of mist pulled tight to its corners, a little rouge, a thin nose, high brows.
const drawFace = (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  pen.beginPath();
  pen.moveTo(w * 0.03, h * 0.08);
  pen.quadraticCurveTo(w * 0.5, h * 0.24, w * 0.97, h * 0.08);
  pen.quadraticCurveTo(w * 0.83, h * 0.5, w * 0.95, h * 0.93);
  pen.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.05, h * 0.93);
  pen.quadraticCurveTo(w * 0.17, h * 0.5, w * 0.03, h * 0.08);
  const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.56);
  g.addColorStop(0, 'rgba(255,226,222,0.85)');
  g.addColorStop(0.6, 'rgba(246,208,220,0.62)');
  g.addColorStop(1, 'rgba(214,190,255,0.16)');
  pen.fillStyle = g;
  pen.fill();
  for (const x of [0.25, 0.75]) {
    const r = pen.createRadialGradient(w * x, h * 0.6, 0, w * x, h * 0.6, w * 0.1);
    r.addColorStop(0, 'rgba(240,96,120,0.5)');
    r.addColorStop(1, 'rgba(240,96,120,0)');
    pen.fillStyle = r;
    pen.fillRect(w * (x - 0.1), h * 0.4, w * 0.2, h * 0.4);
  }
  pen.lineCap = 'round';
  pen.strokeStyle = 'rgba(110,50,70,0.85)';
  pen.lineWidth = h * 0.016;
  for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(w * (0.5 + s * 0.1), h * 0.3); pen.quadraticCurveTo(w * (0.5 + s * 0.2), h * 0.2, w * (0.5 + s * 0.29), h * 0.31); pen.stroke(); }
  pen.strokeStyle = 'rgba(170,90,110,0.7)';
  pen.beginPath(); pen.moveTo(w * 0.485, h * 0.44); pen.quadraticCurveTo(w * 0.47, h * 0.6, w * 0.5, h * 0.61); pen.stroke();
};
const drawEye = (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  const almond = () => { pen.beginPath(); pen.moveTo(w * 0.06, h * 0.55); pen.quadraticCurveTo(w * 0.5, h * 0.02, w * 0.94, h * 0.5); pen.quadraticCurveTo(w * 0.5, h * 0.95, w * 0.06, h * 0.55); };
  almond(); pen.fillStyle = '#FFFAF4'; pen.fill();
  pen.strokeStyle = '#4A2036'; pen.lineWidth = h * 0.09; pen.stroke();
};
const drawIris = (pen, w) => {
  pen.clearRect(0, 0, w, w);
  for (const [r, ink] of [[0.46, '#285A78'], [0.38, '#5AB0D0'], [0.2, '#10202C']]) { pen.fillStyle = ink; pen.beginPath(); pen.arc(w / 2, w / 2, w * r, 0, TAU); pen.fill(); }
  pen.fillStyle = '#FFFFFF'; pen.beginPath(); pen.arc(w * 0.62, w * 0.34, w * 0.09, 0, TAU); pen.fill();
};
const drawLips = (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  pen.beginPath();
  pen.moveTo(w * 0.03, h * 0.4);
  pen.quadraticCurveTo(w * 0.36, h * 0.02, w * 0.5, h * 0.24);
  pen.quadraticCurveTo(w * 0.64, h * 0.02, w * 0.97, h * 0.4);
  pen.quadraticCurveTo(w * 0.5, h * 1.35, w * 0.03, h * 0.4);
  pen.fillStyle = '#D0143C'; pen.fill();
  pen.strokeStyle = '#6A0A24'; pen.lineWidth = h * 0.06;
  pen.beginPath(); pen.moveTo(w * 0.06, h * 0.41); pen.quadraticCurveTo(w * 0.5, h * 0.62, w * 0.94, h * 0.41); pen.stroke();
};

export default {
  id: 'atomiser',
  area: 'pool',
  place: 'on the ledge of the bath mosaic',
  line: 'Scent. Apply sparingly. Moisturise',
  build() {
    const g = new THREE.Group();
    shade(g, 0.062, 0.045, 0.6);
    const play = clockwork();
    const still = crew(g);
    const gold = metals.gold();
    const oval = [1, 1, 0.68];
    // The tray: a looking glass in a beaded gilt rim, on three feet.
    still.put(gold, lathe([[0, 0.002], [0.06, 0.002, 1], [0.064, 0.004], [0.065, 0.0068], [0.063, 0.0082], [0.0608, 0.006, 1], [0, 0.0056]], 48, 2), [0, 0, 0], [0, 0, 0], oval);
    for (let k = 0; k < 44; k += 1) { const a = (k / 44) * TAU; still.put(gold, new THREE.SphereGeometry(0.0015, 6, 4), [Math.sin(a) * 0.0637, 0.0082, Math.cos(a) * 0.0637 * 0.68]); }
    for (const a of [0.5, 2.6, 4.7]) still.put(gold, new THREE.SphereGeometry(0.003, 12, 8), [Math.sin(a) * 0.055, 0.0025, Math.cos(a) * 0.055 * 0.68]);
    still.put(mat('#66727C', { rough: 0.06, metal: 1, shine: 0.8 }), new THREE.CircleGeometry(0.0606, 56).rotateX(-Math.PI / 2), [0, 0.0063, 0], [0, 0, 0], oval);
    // The collar, its cap and finial, the jet and the arm to the hose.
    const X = -0.017;
    still.put(gold, lathe([[0.0125, 0.071, 1], [0.0135, 0.0725], [0.0125, 0.075], [0.0112, 0.076], [0.0112, 0.0815], [0.0125, 0.083], [0.0125, 0.085, 1], [0.0085, 0.087], [0.0065, 0.091], [0.0065, 0.095], [0.0035, 0.098], [0.0026, 0.1], [0.0044, 0.1035], [0.0036, 0.107], [0, 0.109]], 32, 2), [X, 0.006, 0]);
    still.put(gold, new THREE.CylinderGeometry(0.0016, 0.0026, 0.012, 16).rotateX(Math.PI / 2), [X, 0.0985, 0.0105]);
    still.put(gold, new THREE.TorusGeometry(0.0018, 0.0006, 8, 20), [X, 0.0985, 0.0165]);
    still.put(gold, new THREE.CylinderGeometry(0.0024, 0.0024, 0.01, 16).rotateZ(Math.PI / 2), [X + 0.01, 0.0985, 0]);
    still.put(gold, new THREE.CylinderGeometry(0.0007, 0.0007, 0.06, 8), [X, 0.045, 0]);
    // The hose in its silk sleeve.
    const hose = new THREE.CatmullRomCurve3([[X + 0.014, 0.0985, 0], [0.012, 0.099, 0.002], [0.026, 0.084, 0.006], [0.031, 0.06, 0.009], [0.033, 0.047, 0.01]].map((p) => new THREE.Vector3(...p)));
    const silk = mat('#FFFFFF', { map: canvasTex(256, 256, drawSilk), rough: 0.38, shine: 1.5 });
    still.put(silk, new THREE.TubeGeometry(hose, 24, 0.0023, 10));
    still.done();
    // The scent, and the cut glass round it.
    const scent = put(g, lathe([[0, 0], [0.017, 0.0005], [0.0225, 0.005], [0.0235, 0.014], [0.0215, 0.028], [0.017, 0.04, 1], [0, 0.04]], 36, 3), mat('#6A28B8', { rough: 0.12, shine: 0.55, glow: '#5A1EB0', power: 0.5, opacity: 0.86 }), [X, 0.012, 0]);
    const cutGlass = glass('#F2ECFF', { body: 0.1, edge: 0.75, shine: 1.7 });
    const flask = put(g, facets([[0, 0], [0.019, 0], [0.0215, 0.003], [0.029, 0.012], [0.0305, 0.022], [0.027, 0.036], [0.0215, 0.05], [0.0145, 0.06], [0.0118, 0.066], [0.0118, 0.07]], 14), cutGlass, [X, 0.0064, 0]);
    flask.renderOrder = 2;
    // The bulb in its net, its gilt ferrule and its tassel, hung from the hose.
    const bulb = group(g, [0.033, 0.048, 0.01]);
    const bag = put(bulb, lathe([[0.003, 0], [0.008, -0.002], [0.0155, -0.009], [0.0178, -0.017], [0.015, -0.026], [0.007, -0.0325], [0.002, -0.034]], 36, 3), silk);
    bag.material.side = THREE.DoubleSide;
    put(bulb, lathe([[0.0024, 0.004], [0.0042, 0.003], [0.0046, 0], [0.0036, -0.002]], 24), gold);
    const tassel = group(bulb, [0, -0.0345, 0.006], [0.16, 0, 0]);
    const thread = crew(tassel);
    const floss = mat('#E0B860', { rough: 0.5, metal: 0.3, shine: 1.4 });
    thread.put(gold, new THREE.SphereGeometry(0.0028, 16, 12));
    for (let k = 0; k < 26; k += 1) { const a = k * 2.4; const r = 0.0022 * Math.sqrt(k / 26); thread.put(floss, new THREE.CylinderGeometry(0.0007, 0.0005, 0.018, 5, 1, true), [Math.sin(a) * r * 1.7, Math.cos(a) * r * 0.6, 0.0105], [Math.PI / 2, 0, -Math.sin(a) * 0.14]); }
    thread.done();
    // The mist: white, and five colours of it.
    const white = motes(g, 90, '#E6DCFF', { additive: false });
    const colours = RAINBOW.map((c) => motes(g, 14, c));
    const gleam = halo(g, '#FFE8FF', 0.05, [X, 0.0985, 0.02], 0);
    // Her face, in planes a hair apart.
    const face = group(g, [-0.008, 0.158, 0.03]);
    const film = (w, h, tex, at) => { const m = put(face, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), at); m.renderOrder = 5 + at[2] * 1000; m.raycast = () => {}; return m; };
    const skin = film(0.13, 0.082, canvasTex(512, 320, drawFace), [0, 0, 0]);
    const [eyeTex, irisTex] = [canvasTex(128, 64, drawEye), canvasTex(64, 64, drawIris)];
    const eyes = [-1, 1].map((s) => ({ s, white: film(0.021, 0.0105, eyeTex, [s * 0.025, 0.0085, 0.001]), iris: film(0.0072, 0.0072, irisTex, [s * 0.025, 0.0085, 0.002]) }));
    const lips = film(0.026, 0.012, canvasTex(128, 64, drawLips), [0, -0.0185, 0.001]);
    const films = [skin, lips, ...eyes.flatMap((e) => [e.white, e.iris])];
    face.visible = false;

    const state = { count: 0, level: 1, want: 1, age: 9, show: 0, wantShow: 0, blow: 0, mouth: 0, look: [0, 0] };
    const swing = spring(0, 13, 0.14);
    const squeeze = (wait) => {
      play.go(0.42, (p) => { const k = bump(p) ** 0.7; bag.scale.set(1 + 0.12 * k, 1 - 0.06 * k, 1 - 0.5 * k); if (p === 1) swing.push(2); }, wait);
      play.at(wait + 0.12, () => { state.age = 0; });
      play.go(0.5, (p) => { gleam.material.opacity = 0.6 * bump(p); }, wait + 0.1);
      sounds.air(2400, { at: wait, to: 1500, len: 0.09, level: 0.03 });
      sounds.air(5200, { at: wait + 0.11, to: 7600, len: 0.34, level: 0.08, q: 0.8 });
      sounds.air(700, { at: wait + 0.42, to: 1300, len: 0.2, level: 0.02 });
    };
    return {
      group: g,
      line: () => ['Scent. Apply sparingly. Moisturise', 'One squeeze is never enough', 'She has something to say'][state.count % 3],
      click() {
        if (play.busy) return;
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) { state.want = FULL[1]; state.level = 1; squeeze(0); play.go(2.2, () => {}); sounds.tune([0, 4, 7, 11, 14], 0.07, 1568, { at: 0.3, level: 0.014, of: 'glass' }); }
        if (n === 1) {
          state.want = FULL[2];
          squeeze(0);
          squeeze(0.55);
          play.at(0.95, () => { state.wantShow = 1; });
          play.go(1.6, () => {}, 1);
          sounds.tone(392, { at: 1.1, to: 587, len: 0.9, level: 0.03, attack: 0.3, vib: [5, 6] });
        }
        if (n === 2) {
          state.want = FULL[3];
          state.wantShow = 1;
          play.go(1, (p) => { state.look = [0.7 * bump(p) ** 0.5, -(bump(p) ** 0.5)]; });
          // One word, in three soft tones.
          [523, 659, 494].forEach((f, k) => {
            play.go(0.34, (p) => { state.mouth = bump(p); }, 1.2 + k * 0.4);
            sounds.tone(f, { at: 1.2 + k * 0.4, to: f * 0.94, len: 0.36, level: 0.045, attack: 0.07, wave: 'triangle', band: 1400, vib: [6, 7] });
          });
          play.go(1.3, (p) => { state.blow = p; if (p === 1) { state.wantShow = state.show = state.blow = 0; } }, 2.75);
          sounds.air(500, { at: 2.7, to: 1500, len: 1.2, level: 0.06, attack: 0.3, q: 0.7 });
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = Math.min(dt, 0.1);
        state.level += (state.want - state.level) * (1 - Math.exp(-step * 4));
        scent.scale.y = state.level;
        tassel.rotation.z = swing.tick(dt) * 0.25 + 0.03 * Math.sin(t * 1.1);
        bulb.rotation.z = swing.value * 0.05;
        // The mist leaves the jet in a cone, slows, hangs and thins.
        state.age = Math.min(9, state.age + step);
        const [a, blown] = [state.age, out(state.blow)];
        const thin = a < 8.9 ? clamp(a * 12) * Math.exp(-a * 1.15) : 0;
        const away = 1 - Math.exp(-a * 2.6);
        const mote = (set, k, seed, x, y, size, power) => {
          const reach = away * (0.35 + 0.65 * hash(seed * 3.7));
          set.set(k, NOZZLE[0] + x * reach + 0.002 * Math.sin(t + seed), 0.0985 + y * reach + 0.012 * reach * a, 0.018 + 0.06 * reach, size * (0.4 + away), power * thin);
        };
        for (let k = 0; k < white.n; k += 1) {
          if (state.blow > 0) {
            const p = blown * (0.4 + 0.9 * hash(k * 5));
            white.set(k, face.position.x + (hash(k) - 0.5) * 0.12 - p * 0.12, face.position.y + (hash(k * 3) - 0.5) * 0.07 + p * 0.04, face.position.z - p * 0.05, 0.012 + 0.016 * p, 0.45 * bump(state.blow));
          } else mote(white, k, k + 1, (hash(k * 2.3) - 0.5) * 0.1, (hash(k * 4.1) - 0.35) * 0.09, 0.022, 0.32);
        }
        white.done();
        colours.forEach((set, c) => {
          for (let k = 0; k < set.n; k += 1) { const turn = mix(0.25, 2.9, k / (set.n - 1)); const r = 0.062 - c * 0.0055; mote(set, k, 1.5, Math.cos(turn) * r * 1.5, Math.sin(turn) * r * 1.5, 0.014, 0.75); }
          set.done();
        });
        // She draws herself wide and thin, turns to the owner, blinks, and is pleased.
        state.show += (state.wantShow - state.show) * (1 - Math.exp(-step * 2.4));
        const seen = ease(clamp(state.show)) * (1 - state.blow);
        face.visible = seen > 0.01;
        if (!face.visible) return;
        for (const f of films) f.material.opacity = seen * 0.95;
        const eye = ctx?.eye;
        if (eye) face.rotation.set(-0.6 * clamp(Math.atan2(eye.y - face.position.y, Math.hypot(eye.x, eye.z)), -0.6, 0.9), clamp(Math.atan2(eye.x - face.position.x, eye.z - face.position.z), -1.1, 1.1), 0);
        face.position.y = 0.158 + 0.0015 * Math.sin(t * 1.3);
        face.scale.set(mix(0.5, 1, state.show) + 0.9 * blown + 0.012 * Math.sin(t * 1.9), mix(1.3, 1, state.show) - 0.4 * blown, 1);
        const beat = t % 3.7;
        const open = beat < 0.2 ? Math.abs(beat / 0.1 - 1) : 1;
        for (const e of eyes) {
          e.white.scale.y = e.iris.scale.y = Math.max(0.06, open);
          e.iris.position.x = e.s * 0.025 + state.look[0] * 0.0045;
          e.iris.position.y = 0.0085 + state.look[1] * 0.0022;
        }
        lips.scale.set(1.06 - 0.38 * state.mouth, 1 + 0.75 * state.mouth, 1);
      },
    };
  },
};
