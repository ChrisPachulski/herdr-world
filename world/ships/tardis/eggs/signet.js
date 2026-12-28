// A scorched silver signet ring somebody lost by the coats, propped on a horn button that came off with it:
// seven engraved seals set into a black-green face, with ash still in the pits of the shoulders.
// First click: it gets up on its edge, rolls a slow circle and falls ringing down like a coin. Second: it
// taps four times on the button, four times softer, and from far away four answer. Third: green light in
// the stone, a very small laugh, and gold sparks draw a pointed beard and a smile that wink out. While the
// cloister bell rings it is already tapping.
import { THREE, canvasTex, reliefOf, clamp, mix, ease, bump, mat, lathe, put, group, shade, halo, motes, clockwork, spring, sounds, crew, sheet, hash, TAU } from './craft.js';

const IN = 0.0088;                                  // inside of the hoop
const COLLAR = 0.0088;                              // half across the collar that holds the stone
const TOP = 0.0131;                                 // the collar's rim, from the middle of the hoop
const BUTTON = { x: 0.0042, z: 0.0125, r: 0.0105, h: 0.0042 };
const LOOP = 0.0216;                                // half across the circle it rolls: twice round the hoop
const swell = (a) => { const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return ease(clamp(1 - (d - 0.46) / 1.52)); };
const wide = (a) => mix(0.0034, 0.0082, swell(a));
const thick = (a) => mix(0.002, 0.0037, swell(a));

// The script cut into each seal: rings within a ring, their arcs broken, joined by fine lines.
function script(pen, w, ink, bold, count) {
  const c = w / 2;
  const r = w * 0.4;
  pen.strokeStyle = pen.fillStyle = ink;
  const round = (x, y, s, line, from = 0, to = TAU) => { pen.lineWidth = line * w * 0.01 * bold; pen.beginPath(); pen.arc(x, y, s, from, to); pen.stroke(); };
  const dot = (x, y, s) => { pen.beginPath(); pen.arc(x, y, s, 0, TAU); pen.fill(); };
  round(c, c, r, 2.2);
  round(c, c, r * 0.87, 0.9);
  round(c, c, r * 0.24, 1.6);
  dot(c, c, r * 0.07);
  for (let k = 0; k < count; k += 1) {
    const a = k * (TAU / count) + 0.3;
    const s = r * (k % 2 ? 0.14 : 0.2) * (count < 5 ? 1.4 : 1);
    const [x, y] = [c + Math.cos(a) * r * 0.56, c + Math.sin(a) * r * 0.56];
    round(x, y, s, 1.5, k % 3 === 1 ? a + 0.7 : 0, k % 3 === 1 ? a + TAU - 0.7 : TAU);
    if (k % 2 === 0) round(x, y, s * 0.5, 0.9); else dot(x, y, s * 0.3);
    pen.lineWidth = w * 0.009 * bold;
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
    pen.lineTo(c + Math.cos(a) * r * 0.87, c + Math.sin(a) * r * 0.87);
    pen.stroke();
  }
  // Ticks round the edge, in fours.
  for (let k = 0; k < 48; k += 1) if (k % 6 < 4) dot(c + Math.cos((k / 48) * TAU) * r * 0.935, c + Math.sin((k / 48) * TAU) * r * 0.935, w * 0.006 * bold);
}

// Oxide settles in the larger craters. Use the same pits in the colour and relief maps.
function ash(pen, w, h, height = false) {
  pen.fillStyle = height ? '#B0B0B0' : '#8CA8BD';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 6400; i += 1) {
    const x = hash(i * 7.31) * w;
    const y = hash(i * 3.17) * h;
    const r = (i < 320 ? 0.022 : 0.0048) * w * (0.2 + hash(i * 5.4) ** 2);
    pen.globalAlpha = (i < 320 ? 0.24 : 0.55) * hash(i * 1.27);
    pen.fillStyle = i % 4 ? (height ? '#212121' : '#0A121A') : '#FFFFFF';
    pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
  }
  // Burnt patches on both shoulders, with a little copper showing through.
  for (const u of [0.135, 0.865]) {
    const x = w * u;
    const y = h * 0.48;
    const mark = pen.createRadialGradient(x, y, 0, x, y, h * 0.072);
    mark.addColorStop(0, height ? '#000000' : '#744538');
    mark.addColorStop(0.35, '#11171D');
    mark.addColorStop(1, 'rgba(12,19,26,0)');
    pen.globalAlpha = 0.9;
    pen.fillStyle = mark;
    pen.fillRect(x - h * 0.2, y - h * 0.2, h * 0.4, h * 0.4);
  }
  pen.globalAlpha = 1;
}

// The face the sparks draw, in units of its half width: two eyes under arched brows, a moustache curled
// at its ends, a grin, and a beard that comes to a point. [sparks, its line, what it is].
const both = (n, line, what) => [-1, 1].map((k) => [n, (p) => { const [x, y] = line(p); return [x * k, y]; }, what && what + (k > 0 ? ' right' : ' left')]);
const strokes = [
  ...both(20, (p) => [mix(0.04, 0.8, p), 0.42 - 0.17 * Math.sin(p * 3.6) + 0.13 * p ** 3]),
  ...both(18, (p) => [mix(0.05, 0.8, p), 0.36 - 0.25 * Math.sin(p * 3.3) + 0.17 * p ** 3]),
  [24, (p) => [mix(-0.5, 0.5, p), -0.12 - 0.07 * Math.sin(p * Math.PI)], 'grin'],
  [26, (p) => [mix(-0.5, 0.5, p), -0.12 - 0.26 * Math.sin(p * Math.PI)], 'grin'],
  ...both(24, (p) => [0.4 * (1 - p ** 1.9), mix(-0.5, -1.46, p)]),
  ...both(18, (p) => [0.2 * (1 - p ** 1.7), mix(-0.54, -1.34, p)]),
  ...both(14, (p) => [mix(0.24, 0.72, p), 0.98 + 0.13 * Math.sin(p * Math.PI) + 0.05 * p], 'lid'),
  ...both(10, (p) => [mix(0.24, 0.72, p), 0.98 - 0.09 * Math.sin(p * Math.PI) + 0.05 * p], 'under'),
  ...both(7, (p) => [0.48 + 0.045 * Math.cos(p * 5.4), 1.02 + 0.045 * Math.sin(p * 5.4)], 'eye'),
  ...both(18, (p) => [mix(0.16, 0.88, p), 1.22 + 0.2 * Math.sin(p * 2.5) + 0.02 * p], 'brow'),
];

export default {
  id: 'signet',
  line: 'Somebody will be back for this',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const under = shade(g, 0.0135, 0.0115, 0.75);
    shade(g, 0.0115, 0.0115, 0.7, [BUTTON.x, BUTTON.z]);

    // The button: horn, dished, four holes, the thread still in it.
    const horn = mat('#FFFFFF', { rough: 0.45, shine: 0.5, map: canvasTex(256, 256, (pen, w) => {
      pen.fillStyle = '#2C1A0E';
      pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 70; k += 1) { pen.strokeStyle = (k % 3 ? 'rgba(28,14,6,' : 'rgba(168,108,56,') + (0.12 + 0.25 * hash(k)) + ')'; pen.lineWidth = 1 + 5 * hash(k * 3); pen.beginPath(); const y = hash(k * 7) * w; pen.moveTo(0, y); pen.bezierCurveTo(w * 0.3, y + 30 * (hash(k * 2) - 0.5), w * 0.6, y - 40 * (hash(k * 5) - 0.5), w, y + 20); pen.stroke(); }
    }) });
    const { r: br, h: bh } = BUTTON;
    const disc = lathe([[0, 0.0004], [br * 0.6, 0.0004], [br * 0.9, 0.001], [br, bh * 0.5], [br * 0.97, bh * 0.86], [br * 0.88, bh], [br * 0.76, bh * 0.88], [br * 0.6, bh * 0.66], [0, bh * 0.62]], 40, 2);
    const flat = disc.attributes.position;
    for (let k = 0; k < flat.count; k += 1) disc.attributes.uv.setXY(k, 0.5 + flat.getX(k) / br / 2.1, 0.5 + flat.getZ(k) / br / 2.1);
    const still = crew(g);
    const at = (x, y, z) => [BUTTON.x + x, y, BUTTON.z + z];
    still.put(horn, disc, at(0, 0, 0));
    const hole = mat('#0A0502', { rough: 0.9, shine: 0.3 });
    const thread = mat('#B9A27C', { rough: 0.9 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) still.put(hole, new THREE.CircleGeometry(0.00095, 16).rotateX(-Math.PI / 2), at(x * 0.0017, bh * 0.645, z * 0.0017));
    for (const x of [-1, 0, 1]) still.put(thread, new THREE.CapsuleGeometry(0.00028, 0.0034, 3, 8).rotateX(Math.PI / 2).rotateY(0.785), at(x * 0.0004, bh * 0.7 + 0.0002 * (1 - Math.abs(x)), -x * 0.0004));
    const loose = new THREE.CatmullRomCurve3([[0.001, bh * 0.68, 0.0016], [0.005, bh * 0.9, 0.004], [0.0088, bh * 1.12, 0.0046], [0.0118, bh * 0.5, 0.0052], [0.0145, 0.0004, 0.0085], [0.0175, 0.0004, 0.007], [0.0185, 0.0004, 0.0035]].map((p) => new THREE.Vector3(...p)));
    still.put(thread, new THREE.TubeGeometry(loose, 28, 0.00022, 5), at(0, 0, 0));
    still.done();

    // The ring. Its hoop stands in the xy plane, the stone at the top.
    const ring = group(g);
    const silver = mat('#FFFFFF', {
      rough: 0.41, metal: 0.79, shine: 0.75, map: canvasTex(768, 256, ash),
      relief: reliefOf(768, 256, (pen, w, h) => ash(pen, w, h, true), 2.4),
    });
    // Nearly flat sides on the shank, swelling into the same casting as the lip.
    const pow = (v) => Math.sign(v) * Math.abs(v) ** 0.34;
    put(ring, sheet(72, 16, (u, v) => {
      const [a, b] = [u * TAU, v * TAU + Math.PI];
      const t = thick(a) / 2;
      const r = IN + t + t * pow(Math.cos(b));
      return [Math.sin(a) * r, Math.cos(a) * r, -wide(a) * pow(Math.sin(b))];
    }, (u, v) => [u, v], true), silver);
    put(ring, lathe([[0.0069, 0.0089], [0.0081, 0.0105], [0.0086, 0.0124], [COLLAR, TOP],
      [0.0086, TOP + 0.00028], [0.008, TOP + 0.00024], [0.00785, TOP - 0.0005]], 64, 2), silver);

    // Blackened enamel with a seam of green between the raised seals.
    const stone = mat('#02090B', { rough: 0.35, shine: 0.38, glow: '#0CBB8D', power: 0.05 });
    put(ring, new THREE.CylinderGeometry(0.0081, 0.008, 0.0008, 56), stone, [0, TOP - 0.00063, 0]);
    const seals = crew(ring);
    // Four different punches on a single strip, shared by the seven seals.
    const punches = (pen, w, h, height = false) => {
      pen.fillStyle = height ? '#CCCCCC' : '#69849E';
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i += 1) {
        pen.save();
        pen.translate(i * h, 0);
        script(pen, h, '#101926', 2.2, 3 + i);
        if (!height) {
          pen.translate(-1.5, -2);
          script(pen, h, '#B1C3D4', 0.55, 3 + i);
        }
        pen.restore();
      }
    };
    const engraved = mat('#FFFFFF', {
      rough: 0.43, metal: 0.75, shine: 0.82, map: canvasTex(768, 192, punches),
      relief: reliefOf(768, 192, (pen, w, h) => punches(pen, w, h, true), 1.7),
    });
    const seal = lathe([[0.96, 0], [1, 0.27], [0.93, 0.36], [0.85, 0.35, 1], [0, 0.36]], 28, 1);
    const p = seal.attributes.position;
    for (let i = 0; i < 7; i += 1) {
      for (let k = 0; k < p.count; k += 1) seal.attributes.uv.setXY(k, (i % 4 + 0.5 + p.getX(k) / 2) / 4, 0.5 - p.getZ(k) / 2);
      const angle = (i / 6) * TAU + 0.34;
      const d = i ? 0.00535 : 0;
      const r = i ? (i % 2 ? 0.00245 : 0.00193) : 0.00282;
      seals.put(engraved, seal, [Math.cos(angle) * d, TOP - 0.00025, Math.sin(angle) * d], [0, i * 1.7, 0], [r, r, r]);
    }
    seals.done();
    const shine = halo(ring, '#46FFA4', 0.05, [0, TOP + 0.002, 0], 0);
    shine.material.depthTest = false;                // or the floor would cut it across

    // The glint it is found by: a lamp caught on the collar, now and then.
    const glint = halo(ring, '#E7F6FF', 0.004, [-0.0059, TOP + 0.0004, -0.0059], 0);
    // The points it can stand on, to keep it on the floor (and on the button) however it is turned.
    const feet = [];
    for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU; for (const [q, s] of [[1.97, 0.75], [1.75, 0.975]]) for (const e of [-1, 1]) { const r = IN + (thick(a) / 2) * q; feet.push(new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r, e * wide(a) * s)); } }
    for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; feet.push(new THREE.Vector3(Math.cos(a) * COLLAR, TOP + 0.0002, Math.sin(a) * COLLAR)); }
    const foot = new THREE.Vector3();
    const stand = (x, z, button = true) => {
      let need = -1;
      for (const f of feet) {
        foot.copy(f).applyQuaternion(ring.quaternion);
        const d = Math.hypot(x + foot.x - BUTTON.x, z + foot.z - BUTTON.z) / br;
        need = Math.max(need, (button ? bh * (1 - ease(clamp((d - 0.86) / 0.14))) : 0) - foot.y);
      }
      ring.position.set(x, need, z);
    };
    const X = new THREE.Vector3(1, 0, 0);
    const Y = new THREE.Vector3(0, 1, 0);
    const Z = new THREE.Vector3(0, 0, 1);
    const [turn, extra, axis] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()];
    // How far it leans when the collar lies on the button: found once, by halves.
    let [low, high] = [0.9, 1.5];
    for (let k = 0; k < 16; k += 1) {
      const m = (low + high) / 2;
      ring.quaternion.setFromAxisAngle(X, m);
      stand(0, 0, false);
      let head = 1;
      for (const f of feet.slice(-24)) head = Math.min(head, foot.copy(f).applyQuaternion(ring.quaternion).y + ring.position.y);
      if (head > bh) low = m; else high = m;
    }
    const LEAN = low;
    const lying = new THREE.Quaternion().setFromAxisAngle(X, LEAN);
    // Leaning up from where it lies by d, toward the side a.
    const lie = (d = 0, a = 0) => { ring.quaternion.copy(lying).premultiply(extra.setFromAxisAngle(axis.set(Math.cos(a), 0, Math.sin(a)), -d)); stand(0, 0); };
    lie();

    // The sparks.
    const total = strokes.reduce((n, [c]) => n + c, 0);
    const sky = group(g, [0, 0.053, 0.004]);
    const sparks = motes(sky, total + 24, '#FFC350');
    const glow = halo(sky, '#FF9C30', 0.075, [0, -0.002, -0.004], 0);
    const state = { count: 0, face: -1, light: 0, want: 0, flash: 0, next: 0, rest: true, tapping: false, asked: false };
    const tilt = spring(0, 34, 0.32);

    const rap = (wait, level, high = 0.3) => {
      play.go(0.17, (q) => { lie(high * Math.sin(Math.min(1, q * 1.06) * Math.PI) ** 0.8 * (q < 1 ? 1 : 0)); if (q === 1) state.flash = Math.max(state.flash, 0.35 + level * 5); }, wait);
      sounds.struck(820, { at: wait + 0.17, of: 'wood', level: level, len: 1 });
      sounds.struck(2650, { at: wait + 0.17, of: 'bell', level: level * 0.16, len: 0.3 });
      sounds.thud(wait + 0.17, level * 0.5, 150);
    };
    const four = (wait, level, high) => { for (let k = 0; k < 4; k += 1) rap(wait + k * 0.235, level * (k === 0 ? 1.25 : 1), high); };

    const roll = () => {
      // Up on its edge, a breath, round, and down.
      play.go(0.75, (q) => lie(LEAN * (ease(q) - 0.1 * bump(q * 1.6) * (q < 0.6 ? 1 : 0)), 0));
      sounds.struck(3100, { at: 0.05, of: 'bell', level: 0.018, len: 0.4 });
      play.go(3.1, (q) => {
        const s = ease(q) * TAU;
        const quick = bump(q);
        const wobble = 0.05 * Math.sin(q * 19) * (1 - quick);
        ring.quaternion.setFromAxisAngle(Y, s).multiply(turn.setFromAxisAngle(X, -0.24 * quick + wobble)).multiply(extra.setFromAxisAngle(Z, -s * 2));
        stand(Math.sin(s) * LOOP, -LOOP + Math.cos(s) * LOOP);
      }, 0.85);
      sounds.air(900, { at: 0.95, to: 1500, len: 1.5, level: 0.022, q: 3, attack: 0.5 });
      sounds.air(1500, { at: 2.3, to: 700, len: 1.5, level: 0.02, q: 3, attack: 0.1 });
      for (const w of [1.95, 2.85]) { sounds.struck(1500, { at: w, of: 'tin', level: 0.02, len: 0.4 }); sounds.thud(w, 0.03, 130); }
      // Down like a coin: slower and slower to lie, quicker and quicker to ring.
      play.go(2.5, (q) => {
        const d = q < 0.16 ? mix(LEAN, 0.62, (q / 0.16) ** 2) : 0.62 * (1 - (q - 0.16) / 0.84) ** 1.25;
        const a = q < 0.1 ? 0 : ((q - 0.1) / 0.9) ** 2.1 * TAU * 8;
        lie(q === 1 ? 0 : d, a);
      }, 4.0);
      for (let k = 0; k < 17; k += 1) { const w = 4.4 + 2.05 * (k / 17) ** 0.62; sounds.struck(2350 + 34 * k, { at: w, of: 'bell', level: 0.05 * (1 - k / 21), len: 0.75 - 0.028 * k }); }
      sounds.struck(2350, { at: 6.48, of: 'bell', level: 0.04, len: 1.6 });
      play.at(6.5, () => { state.flash = 0.7; });
    };
    const knock = (ctx) => {
      four(0.15, 0.1, 0.34);
      four(1.75, 0.035, 0.16);
      // It holds its breath, head up. Then, a very long way off.
      play.go(0.5, (q) => lie(0.13 * ease(q)), 3.0);
      play.go(1.5, () => lie(0.13), 3.5);
      for (let k = 0; k < 4; k += 1) {
        const w = 3.75 + k * 0.235;
        for (const [late, l] of [[0, 1], [0.31, 0.4], [0.66, 0.18]]) { sounds.tone(92, { at: w + late, to: 58, len: 0.26, level: 0.085 * l, attack: 0.012 }); sounds.air(210, { at: w + late, len: 0.12, level: 0.03 * l, kind: 'lowpass' }); }
        play.at(w, () => { state.flash = 0.75; });
      }
      play.go(0.22, (q) => { lie(0.13 * (1 - q * q)); if (q === 1) state.flash = 0.4; }, 5.1);
      sounds.struck(820, { at: 5.32, of: 'wood', level: 0.02, len: 1 });
      play.at(4.9, () => ctx.say('Something answered'));
    };
    const laugh = () => {
      state.want = 1;
      sounds.tone(196, { to: 392, len: 1.0, level: 0.03, attack: 0.5, wave: 'triangle' });
      // Heh, heh, heh, heh, heh: it shakes with it.
      const heh = (wait, n, f, level) => { for (let k = 0; k < n; k += 1) { const w = wait + k * 0.15; const note = f * 2 ** (-k / 9); sounds.tone(note * 1.16, { at: w, to: note, len: 0.12, level, wave: 'triangle', attack: 0.012, band: 2400 }); sounds.tone(note * 2.3, { at: w, to: note * 2, len: 0.09, level: level * 0.3, attack: 0.01 }); play.at(w, () => { tilt.push(3.2); state.flash = 1; }); } };
      heh(1.0, 3, 520, 0.05);
      heh(1.65, 6, 620, 0.055);
      play.go(6.2, (q) => { state.face = q < 1 ? q * 6.2 : -1; if (q === 1) state.want = 0; }, 0.4);
      for (let k = 0; k < 9; k += 1) sounds.struck(2093 * 2 ** ([0, 3, 7, 10, 12, 15, 19, 22, 24][k] / 12), { at: 0.55 + k * 0.16, of: 'glass', level: 0.012, len: 0.7 });
      heh(4.35, 2, 440, 0.03);
      for (let k = 0; k < 12; k += 1) sounds.struck(3400 + 1500 * hash(k), { at: 5.0 + k * 0.1, of: 'glass', level: 0.009, len: 0.25 });
    };
    const press = (ctx) => {
      const n = state.count % 3;
      state.count += 1;
      [roll, knock, laugh][n](ctx);
    };
    return {
      group: g,
      line: (ctx) => (ctx?.cloister ? 'It heard the bell first' : ['Somebody will be back for this', 'It is keeping time to something', 'Whoever he was, he was pleased'][state.count % 3]),
      click(part, ctx) { if (play.busy) state.asked = state.tapping; else press(ctx); },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = Math.min(dt, 0.1);
        // The bell has it tapping by itself; now and then the stone catches the light when it is not.
        // A click that comes while it taps by itself waits for the fourth.
        if (!play.busy) state.tapping = false;
        if (state.asked && !play.busy) { state.asked = false; press(ctx); }
        if (ctx.cloister && !play.busy && t > state.next) { four(0.05, 0.03, 0.2); state.next = t + 2.4; state.tapping = true; }
        const shake = tilt.tick(step);
        if (state.face >= 0 || Math.abs(shake) > 0.002) { lie(Math.max(0, 0.03 + shake * 0.6) * (state.face >= 0 || shake > 0 ? 1 : 0)); state.rest = false; }
        else if (!play.busy && !state.rest) { lie(); state.rest = true; }
        state.light += (state.want - state.light) * (1 - Math.exp(-step * 3.5));
        state.flash *= Math.exp(-step * 6);
        const near = clamp(1.4 - ctx.eye.length() * 1.6);
        const power = 0.04 + 0.12 * near * (0.6 + 0.4 * Math.sin(t * 1.1)) + 0.95 * state.light + 0.7 * state.flash;
        stone.emissiveIntensity = power;
        shine.scale.setScalar(0.004 + 0.046 * clamp(state.light + state.flash));
        shine.material.opacity = 0.42 * state.light + 0.34 * state.flash;
        under.position.set(ring.position.x, 0.0012, ring.position.z);
        const beat = play.busy ? 0 : bump((((t * 0.23) % 1) + 1) % 1 / 0.16) ** 3;
        glint.material.opacity = beat;
        glint.material.rotation = t;
        glint.scale.setScalar(0.004 + beat * clamp(0.01 + 0.075 * ctx.eye.length(), 0, 0.1));
        // The face: a spark runs along each line and leaves it lit; it grins, winks, and goes out.
        const f = state.face;
        sparks.points.visible = f >= 0;
        glow.material.opacity = f < 0 ? 0 : 0.2 * ease(clamp(f / 1.5)) * (1 - ease(clamp((f - 4.7) / 1.2)));
        if (f < 0) return;
        sky.rotation.y = Math.atan2(ctx.eye.x, ctx.eye.z);
        sky.rotation.order = 'YXZ';
        sky.rotation.x = -0.8 * Math.atan2(Math.max(0, ctx.eye.y - 0.05), Math.hypot(ctx.eye.x, ctx.eye.z));
        const grin = ease(clamp((f - 2.6) / 0.4));
        const wink = ease(clamp((f - 3.55) / 0.14)) * (1 - ease(clamp((f - 4.0) / 0.2)));
        const size = 0.0155;
        let i = 0;
        strokes.forEach(([n, line, what], s) => {
          const drawn = clamp((f - 0.15 - (s >> 1) * 0.21) / 0.6);
          for (let k = 0; k < n; k += 1, i += 1) {
            const q = k / (n - 1);
            let [x, y] = line(q);
            if (what === 'grin') { x *= 1 + 0.14 * grin; y += 0.3 * grin * x * x; }
            if (what?.startsWith('brow')) y += 0.1 * grin + (what === 'brow right' ? -0.17 : 0.1) * wink;
            if (what === 'lid right' || what === 'under right' || what === 'eye right') y = mix(y, 0.95 + 0.07 * Math.sin(((x - 0.24) / 0.48) * Math.PI), wink);
            const here = clamp((drawn - q * 0.94) / 0.06);
            const fresh = Math.exp(-Math.max(0, drawn - q) * 9) * (drawn < 1 ? 1 : 0);
            const gone = clamp((f - 4.8 - hash(i * 3.7) * 1.1) / 0.16);
            const drop = gone > 0 ? 0.12 * gone : 0;
            const twinkle = 0.78 + 0.22 * Math.sin(t * 11 + i * 2.3);
            sparks.set(i, x * size + 0.0002 * Math.sin(t * 5 + i), (y - drop) * size + 0.0002 * Math.cos(t * 4 + i * 1.7), 0.0006 * Math.sin(i), 0.002 + 0.0022 * fresh + 0.003 * bump(gone), here * (gone >= 1 ? 0 : 1) * twinkle);
          }
        });
        // Those that fly up out of the stone to begin with.
        for (let k = 0; k < 24; k += 1, i += 1) {
          const q = clamp((f - hash(k) * 1.2) / 0.8);
          const a = hash(k * 5) * TAU + q * 4;
          sparks.set(i, Math.cos(a) * 0.012 * bump(q), mix(-0.04, 0.006, q), 0.012 * (1 - q) + Math.sin(a) * 0.004, 0.0016, q > 0 && q < 1 ? bump(q) : 0);
        }
        sparks.done();
      },
    };
  },
};
