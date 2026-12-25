// A black bakelite telephone of the nineteen forties, left on the floor by the wall. Its plaited cord
// ends in three bare wires and goes nowhere, which has never stopped it. It rings when the other
// telephone has been dialled, and once for an owner somebody is waiting for. Click one: the handset
// lifts, a far voice talks, the handset follows its own cord to the bare end and lies down puzzled.
// Click two: the dial turns by itself through three figures, and somewhere else a telephone rings.
// Click three: the line itself has a question, and crackles it out of the bare wires.
import { THREE, mat, metals, lathe, cut, shape, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, tiled, cloud, scratch, disc, sheet, bar, crew, hash, mix, ease, back, bounce, bump, clamp, TAU } from './craft.js';

const TILT = 0.777;                                 // how far the dial leans back
const REST = 0.1275;                                // the handset's middle, lying in its cradle
const END = [0.112, 0.0045, 0.082];                 // where the cord stops
const HOLE = 0.0243;                                // the finger holes, from the middle of the dial
const angle = (n) => (60 + 30 * ((n + 9) % 10)) * Math.PI / 180;
const travel = (n) => angle(n) - 15 * Math.PI / 180;

// The case, bottom to top: height, half its width, its front and its back.
const CASE = [
  [0.0030, 0.0760, 0.0930, -0.0830], [0.0036, 0.0790, 0.0962, -0.0862], [0.0070, 0.0802, 0.0975, -0.0875],
  [0.0112, 0.0800, 0.0970, -0.0872], [0.0126, 0.0780, 0.0946, -0.0852], [0.0140, 0.0778, 0.0940, -0.0850],
  [0.0200, 0.0758, 0.0890, -0.0838], [0.0300, 0.0715, 0.0800, -0.0800], [0.0450, 0.0655, 0.0653, -0.0735],
  [0.0600, 0.0602, 0.0505, -0.0665], [0.0750, 0.0560, 0.0358, -0.0600], [0.0850, 0.0538, 0.0262, -0.0565],
  [0.0930, 0.0525, 0.0200, -0.0540], [0.0975, 0.0508, 0.0168, -0.0518], [0.1002, 0.0470, 0.0125, -0.0480], [0.1022, 0.0390, 0.0045, -0.0400], [0.1040, 0.0250, -0.0060, -0.0300], [0.1046, 0.0110, -0.0120, -0.0240], [0.1047, 0.0001, -0.0179, -0.0181],
];
const pow = (v) => Math.sign(v) * Math.abs(v) ** 0.42;
const casing = () => sheet(60, CASE.length - 1, (u, v) => {
  const [y, w, front, rear] = CASE[Math.round(v * (CASE.length - 1))];
  const a = u * TAU;
  return [pow(Math.sin(a)) * w, y, (front + rear) / 2 + pow(Math.cos(a)) * (front - rear) / 2];
}, (u, v) => [u * 2, v], true);

// Bakelite: near black, with the brown wood flour that shows in it where a lamp falls.
const bakelite = () => mat('#FFFFFF', { rough: 0.22, shine: 0.95, map: tiled(canvasTex(256, 256, (pen, w, h) => {
  pen.fillStyle = '#17110E';
  pen.fillRect(0, 0, w, h);
  cloud(pen, w, h, 40, 'rgba(84,44,22,', 0.2, 5);
  cloud(pen, w, h, 26, 'rgba(4,3,3,', 0.4, 9);
  for (let k = 0; k < 46; k += 1) scratch(pen, w, h, k, 'rgba(190,150,120,0.1)');
})) });
// Brown cotton, plaited, with a gold thread in it.
const plait = () => mat('#FFFFFF', { rough: 0.9, shine: 0.8, map: tiled(canvasTex(64, 64, (pen, w, h) => {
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
const plate = () => canvasTex(512, 512, (pen, w) => {
  pen.fillStyle = '#EFE6CF';
  pen.fillRect(0, 0, w, w);
  cloud(pen, w, w, 18, 'rgba(120,80,30,', 0.12, 3);
  pen.fillStyle = '#17120F';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = '700 74px Gill Sans, Helvetica, sans-serif';
  for (let n = 0; n < 10; n += 1) pen.fillText(String(n), w / 2 + Math.cos(angle(n)) * w * 0.358, w / 2 - Math.sin(angle(n)) * w * 0.358 + 4);
});
const card = () => canvasTex(256, 256, (pen, w) => {
  pen.fillStyle = '#F3EAD2';
  pen.fillRect(0, 0, w, w);
  cloud(pen, w, w, 10, 'rgba(130,86,30,', 0.16, 7);
  pen.strokeStyle = '#8E2A1E';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(w / 2, w / 2, w * 0.43, 0, TAU);
  pen.stroke();
  pen.fillStyle = '#2A1D16';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = '700 34px Gill Sans, Helvetica, sans-serif';
  pen.fillText('NUMBER', w / 2, 80);
  pen.font = 'italic 700 50px Georgia, serif';
  pen.fillText('not yet', w / 2, 126);
  pen.font = '700 34px Gill Sans, Helvetica, sans-serif';
  pen.fillText('ISSUED', w / 2, 178);
});
// Chrome spun on a wheel: bright and dark fans of light, and the fine rings the tool left.
const spun = () => canvasTex(256, 256, (pen, w) => {
  pen.fillStyle = '#A39C90';
  pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 90; k += 1) {
    const a = (k / 90) * TAU;
    const v = 0.5 + 0.5 * Math.sin(a * 4 + 0.7) * Math.cos(a * 2 - 0.4);
    pen.fillStyle = v > 0.5 ? 'rgba(255,246,228,' + (v - 0.5) * 1.1 + ')' : 'rgba(26,18,14,' + (0.5 - v) * 1.5 + ')';
    pen.beginPath();
    pen.moveTo(w / 2, w / 2);
    pen.arc(w / 2, w / 2, w * 0.7, a, a + TAU / 88);
    pen.fill();
  }
  for (let k = 0; k < 40; k += 1) {
    pen.strokeStyle = k % 2 ? 'rgba(20,14,10,0.16)' : 'rgba(255,250,240,0.14)';
    pen.lineWidth = 0.8;
    pen.beginPath();
    pen.arc(w / 2, w / 2, (0.2 + 0.31 * (k / 40)) * w, 0, TAU);
    pen.stroke();
  }
});
const pierced = () => canvasTex(128, 128, (pen, w) => {
  pen.fillStyle = '#1B1410';
  pen.fillRect(0, 0, w, w);
  pen.fillStyle = '#000000';
  for (const [n, r] of [[1, 0], [6, 0.13], [12, 0.26]]) for (let k = 0; k < n; k += 1) disc(pen, w / 2 + Math.cos((k / n) * TAU) * r * w, w / 2 + Math.sin((k / n) * TAU) * r * w, 5.4);
});

// The question mark, drawn from its foot up and round, u 0 to 1; its dot is laid apart.
const HOOK = new THREE.CatmullRomCurve3([[0, 0.017], [0, 0.024], [0.004, 0.0305], [0.0105, 0.037], [0.0125, 0.045], [0.0085, 0.0525], [0, 0.0555], [-0.0085, 0.0525], [-0.012, 0.0455]].map(([x, y]) => new THREE.Vector3(x, y, 0)));

export default {
  id: 'telephone',
  area: 'corridor',
  place: 'on the corridor floor by the wall, a step from the console room',
  line: 'Connected to nothing. Expecting a call',
  build() {
    const g = new THREE.Group();
    shade(g, 0.088, 0.1, 0.8, [0, 0.004]);
    const black = bakelite();
    const chrome = metals.silver();
    const plated = mat('#B9B2A6', { rough: 0.3, metal: 0.9, shine: 0.75, map: spun() });
    const cotton = plait();
    const phone = group(g);
    const still = crew(phone);
    still.put(black, casing(), [0, 0, 0]);
    const rubber = mat('#2A2422', { rough: 0.9 });
    for (const [x, z] of [[-0.058, 0.07], [0.058, 0.07], [-0.058, -0.062], [0.058, -0.062]]) still.put(rubber, new THREE.CylinderGeometry(0.008, 0.009, 0.0045, 20), [x, 0.0022, z]);
    // Where the cords go in, and the two screws that hold the base on.
    for (const x of [-0.034, 0.034]) still.put(rubber, lathe([[0.0062, 0], [0.0066, 0.0018], [0.0056, 0.0042], [0.0036, 0.0052]], 18, 1).rotateX(-Math.PI / 2), [x, 0.0125, -0.0838]);
    for (const x of [-0.05, 0.05]) still.put(metals.oldBrass(), lathe([[0.0036, 0], [0.0034, 0.0008], [0.002, 0.0014], [0, 0.0016]], 18, 1).rotateX(-Math.PI / 2 + 0.16), [x, 0.022, -0.0822]);
    // The cradle: a pair of horns at each end, and the two plungers the handset sits on.
    for (const s of [-1, 1]) {
      still.put(black, bar([[0, 0.034, -0.0275], [0, 0.0285, -0.0262], [0, 0.0145, -0.0195], [0, 0.0075, -0.009], [0, 0.006, 0], [0, 0.0075, 0.009], [0, 0.0145, 0.0195], [0, 0.0285, 0.0262], [0, 0.034, 0.0275]], (v) => 0.0062 - 0.0022 * Math.abs(v * 2 - 1) ** 4, 18, 10), [s * 0.036, 0.1, -0.018]);
      for (const z of [-1, 1]) still.put(black, new THREE.SphereGeometry(0.0046, 10, 6), [s * 0.036, 0.134, -0.018 + z * 0.0275]);
    }
    still.done();
    const pins = group(phone, [0, 0.107, -0.018]);
    const pin = crew(pins);
    for (const s of [-1, 1]) pin.put(chrome, lathe([[0.0032, -0.008], [0.0032, 0.006], [0.0026, 0.0078], [0, 0.0083]], 16, 1), [s * 0.024, 0, 0]);
    pin.done();

    // The dial: a black collar, an enamel plate with the figures, the chrome wheel over it.
    const dial = group(phone, [0, 0.0560, 0.0548], [-TILT, 0, 0]);
    const set = crew(dial);
    set.put(black, lathe([[0.0425, -0.004], [0.0425, 0.003], [0.0405, 0.0062], [0.0378, 0.0072], [0.0364, 0.0062], [0.036, 0.003]], 52, 2).rotateX(Math.PI / 2), [0, 0, 0]);
    set.put(chrome, new THREE.TorusGeometry(0.0366, 0.0008, 5, 48), [0, 0, 0.0068]);
    set.put(chrome, bar([[0.0375, 0.0098, 0.0066], [0.034, 0.0092, 0.0088], [0.0285, 0.0076, 0.0092], [0.0215, 0.0058, 0.0086]], (v) => 0.0017 - 0.0006 * v, 12, 10), [0, 0, 0]);
    set.done();
    put(dial, new THREE.CircleGeometry(0.0362, 56), mat('#FFFFFF', { rough: 0.3, map: plate() }), [0, 0, 0.0032]);
    const wheel = group(dial, [0, 0, 0.0052]);
    const round = (r, n, x = 0, y = 0, way = 1) => Array.from({ length: n }, (_, k) => new THREE.Vector2(x + Math.cos((k / n) * TAU * way) * r, y + Math.sin((k / n) * TAU * way) * r));
    const holes = Array.from({ length: 10 }, (_, n) => new THREE.Path(round(0.0056, 16, Math.cos(angle(n)) * HOLE, Math.sin(angle(n)) * HOLE, -1)));
    const disk = cut(shape(new THREE.Shape(round(0.0332, 56)), holes), 0.0016, 0.0004, 1);
    const flat = disk.attributes.uv;
    for (let k = 0; k < flat.count; k += 1) flat.setXY(k, disk.attributes.position.getX(k) / 0.0668 + 0.5, disk.attributes.position.getY(k) / 0.0668 + 0.5);
    put(wheel, disk, plated);
    put(wheel, lathe([[0.0152, 0.0012], [0.0152, 0.0022], [0.0144, 0.0028], [0.0134, 0.0024]], 40, 1).rotateX(Math.PI / 2), chrome);
    put(wheel, new THREE.CircleGeometry(0.0138, 44), mat('#FFFFFF', { rough: 0.35, map: card() }), [0, 0, 0.0023]);

    // The handset: an ear at its right, a mouth at its left.
    const hand = group(phone, [0, REST, -0.018]);
    const grip = crew(hand);
    grip.put(black, bar([[-0.095, -0.0165, 0], [-0.087, -0.0062, 0], [-0.072, 0, 0], [-0.05, 0.0012, 0], [0, 0.002, 0], [0.05, 0.0012, 0], [0.072, 0, 0], [0.087, -0.0062, 0], [0.095, -0.0165, 0]], (v) => (0.0098 + 0.0036 * Math.abs(v * 2 - 1) ** 3) * Math.min(1, 0.1 + Math.min(v, 1 - v) * 14), 24, 16), [0, 0, 0]);
    grip.put(black, lathe([[0, -0.0225], [0.013, -0.0228], [0.0205, -0.0262], [0.0238, -0.0238], [0.0246, -0.0165, 1], [0.0236, -0.0155], [0.0234, -0.0105], [0.0205, 0], [0.0145, 0.0072], [0.007, 0.0103], [0, 0.0108, 1]], 40, 2), [0.09, -0.004, 0], [0, 0, -0.26]);
    grip.put(black, lathe([[0, -0.0275], [0.012, -0.028], [0.0195, -0.0325], [0.0232, -0.0305], [0.0238, -0.0225, 1], [0.0222, -0.0215], [0.0195, -0.014], [0.0172, -0.003], [0.0135, 0.0058], [0.007, 0.0098], [0, 0.0106, 1]], 40, 2), [-0.09, -0.004, 0], [0, 0, 0.26]);
    grip.put(rubber, lathe([[0.0042, 0], [0.0036, 0.005], [0.0029, 0.012]], 12, 1), [-0.108, -0.006, 0], [0, 0, 1.75]);
    grip.done();
    const gauze = mat('#FFFFFF', { rough: 0.4, map: pierced() });
    for (const [s, deep] of [[1, 0.0231], [-1, 0.0282]]) {
      const face = group(hand, [s * 0.09, -0.004, 0], [0, 0, -s * 0.26]);
      put(face, new THREE.CircleGeometry(0.0128, 30).rotateX(Math.PI / 2), gauze, [0, -deep, 0]);
    }

    // The two cords. The handset's follows the handset; the other sets off for the wall and gives up.
    const tie = new THREE.Vector3();
    const hang = (up) => {
      tie.set(-0.119, -0.004, 0).applyEuler(hand.rotation).add(hand.position);
      const [x, y, z] = [tie.x, tie.y, tie.z];
      return bar([[x, y, z], [x - 0.012, y - 0.022, z - 0.006], [mix(x - 0.012, -0.12, 0.6), 0.034 + up * 0.55, -0.04], [-0.122, 0.0045 + up * 0.12, -0.072], [-0.088, 0.0036, -0.108], [-0.052, 0.006, -0.105], [-0.034, 0.0125, -0.08]], 0.0029, 32, 6, { strands: 3, twist: 90 });
    };
    const lead = put(phone, hang(0), cotton);
    lead.frustumCulled = false;
    let drawn = '';
    const follow = () => {
      const now = [...hand.position.toArray(), hand.rotation.x, hand.rotation.y, hand.rotation.z].map((v) => v.toFixed(5)).join();
      if (now === drawn) return;
      drawn = now;
      const next = hang(hand.position.y - REST);
      for (const name of ['position', 'normal']) { lead.geometry.attributes[name].array.set(next.attributes[name].array); lead.geometry.attributes[name].needsUpdate = true; }
    };
    put(g, bar([[0.034, 0.0125, -0.08], [0.05, 0.006, -0.1], [0.082, 0.0034, -0.104], [0.116, 0.0034, -0.074], [0.118, 0.0034, -0.034], [0.1, 0.0034, 0.004], [0.1, 0.0034, 0.04], [0.107, 0.0036, 0.062], END], 0.0031, 44, 6, { strands: 3, twist: 90 }), cotton);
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
      group: g,
      line: () => ['Connected to nothing. Expecting a call', 'It has a number in mind. Let it dial', 'The line has a question'][state.count % 3],
      click(part, ctx) {
        if (play.busy) return;
        bell.clear();
        state.ringing = 0;
        const n = state.count % 3;
        const lap = Math.floor(state.count / 3);
        state.count += 1;
        const { eye } = ctx;
        state.face = eye ? clamp(Math.atan2(eye.x, eye.z), -0.6, 0.6) : 0;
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
        hand.position.set(shake * 0.0015, REST + state.up + state.ringing * 0.0012 * Math.abs(Math.sin(t * 95)) + hover * (0.0016 * Math.sin(t * 2.3) + 0.003 * state.voice), -0.018 + hover * 0.012);
        hand.rotation.set(hover * 0.1 * Math.sin(t * 1.7), state.look, state.nod + (hover ? 0.05 * state.voice : 0) + wob * hover + shake * 0.02);
        pins.position.y = 0.107 + 0.006 * press.tick(dt);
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
        const turn = ctx.eye ? Math.atan2(ctx.eye.x - END[0], ctx.eye.z - END[2] - 0.02) : 0;
        const [c, d] = [Math.cos(turn), Math.sin(turn)];
        // It leans back to face whoever stands over it.
        const lean = ctx.eye ? 0.75 * Math.atan2(Math.max(0, ctx.eye.y - 0.06), Math.hypot(ctx.eye.x - END[0], ctx.eye.z - END[2])) : 0;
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
