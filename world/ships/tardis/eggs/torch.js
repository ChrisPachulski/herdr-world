// A heavy torch of chrome and red enamel left on the library floor, and a carved queen strayed from
// some chess set, standing before it. First click: the switch slides home, a cone of light, and the
// queen's shadow lies long across the floor. Second: count again. A stout little shadow that is nobody's
// slips out from behind hers, is noticed, does its best to pass for a chess piece, gives up and waves.
// Third: it tiptoes up to the lamp, finds it warm and sits down; the torch goes out, two small lights
// look out of the dark, blink, and are gone. Every other time round it has borrowed the queen's crown.
import { THREE, mat, stuffs, glass, lit, lathe, turned, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, cloud, hash, mix, ease, bump, back, out, clamp, crew, cut, roundRect, disc, TAU, LOW } from './craft.js';

const TURN = 0.84;                                  // how far the beam points away to the back
const LENS = 0.055;                                 // where the lens is, along the beam
const QUEEN = [0.118, -0.016];                      // where she stands, along and across
const POOL = [0.046, 0.4, 0.36];                    // where the pool begins, how long, how wide
const S = 1600;                                     // the pool's picture, points to a metre
const WARM = '#FFD79A';

// The queen, turned in boxwood: how wide at each height.
const CARVED = [[0, 0.001], [0.0142, 0.001, 1], [0.0149, 0.0028], [0.0144, 0.0052], [0.0124, 0.0068, 1], [0.0129, 0.0083], [0.0112, 0.0102, 1], [0.0086, 0.014], [0.0063, 0.022], [0.0052, 0.033], [0.0057, 0.0415, 1], [0.0088, 0.0428], [0.0089, 0.0444], [0.0062, 0.0458, 1], [0.0075, 0.0472], [0.0074, 0.0484], [0.0056, 0.0496, 1], [0.0056, 0.053], [0.0074, 0.0592], [0.0094, 0.0632, 1], [0.0084, 0.0638], [0.0066, 0.0625, 1], [0.0045, 0.0646], [0, 0.0656]];

export default {
  id: 'torch',
  area: 'library',
  place: 'on the floor of the further aisle, by the shelves',
  line: 'A torch, for counting shadows by',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const rig = group(g, [0, 0, 0], [0, TURN, 0]);
    const chrome = mat('#B4BAC0', { rough: 0.13, metal: 1, shine: 1.15 });
    const dark = mat('#17130F', { rough: 0.6, metal: 0.2 });
    shade(rig, 0.1, 0.03, 0.8, [-0.04, 0]);
    shade(rig, 0.02, 0.02, 0.75, QUEEN);

    ///////////////
    // The torch
    ///////////////
    // It lies on its rim and its tail, so it looks up a little.
    const barrel = group(rig, [LENS - 0.19, 0.0176, 0], [0, 0, -Math.PI / 2 + 0.061]);
    const pile = crew(barrel);
    pile.put(chrome, lathe([[0, 0], [0.0095, 0, 1], [0.011, 0.0012], [0.0158, 0.002], [0.0176, 0.0048], [0.0178, 0.0068, 1], [0.0171, 0.0075], [0.0171, 0.0165, 1], [0.0179, 0.0172], [0.0179, 0.0198], [0.0166, 0.0212]], 40, 2));
    for (let k = 0; k < 4; k += 1) pile.put(chrome, new THREE.TorusGeometry(0.0171, 0.0007, 5, 32).rotateX(Math.PI / 2), [0, 0.0088 + k * 0.0022, 0]);
    pile.put(chrome, lathe([[0.0166, 0.1165], [0.0182, 0.1172], [0.0184, 0.119], [0.0174, 0.1206, 1], [0.0176, 0.124], [0.0192, 0.133], [0.0236, 0.146], [0.0264, 0.157], [0.0268, 0.1665, 1], [0.0258, 0.1675], [0.0258, 0.1692, 1], [0.0278, 0.1702], [0.0285, 0.173], [0.0285, 0.185], [0.0277, 0.1888], [0.0262, 0.19], [0.0247, 0.1888], [0.0243, 0.183]], 40, 2));
    // The milled grip of its rim.
    for (let k = 0; k < 32; k += 1) { const a = ((k + 0.5) / 32) * TAU; pile.put(chrome, new THREE.CapsuleGeometry(0.0007, 0.0085, 1, 5), [Math.sin(a) * 0.0285, 0.179, Math.cos(a) * 0.0285]); }
    // A ring to hang it by, folded down against the floor side.
    pile.put(chrome, new THREE.TorusGeometry(0.0085, 0.0011, 8, 32), [0, -0.0055, 0], [0, 1.35, 0]);
    pile.put(chrome, new THREE.CapsuleGeometry(0.0022, 0.005, 4, 12).rotateX(Math.PI / 2), [0, 0.0006, 0]);
    pile.done();
    // Red enamel over fluted brass, chipped where it has been dropped.
    const enamel = mat('#FFFFFF', { rough: 0.24, metal: 0.1, shine: 0.62, map: canvasTex(512, 512, (pen, w, h) => {
      pen.fillStyle = '#960E16';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 40, 'rgba(60,0,6,', 0.22, 5);
      for (const y of [0, h]) { const s = pen.createLinearGradient(0, y, 0, Math.abs(y - 36)); s.addColorStop(0, 'rgba(24,4,4,0.75)'); s.addColorStop(1, 'rgba(24,4,4,0)'); pen.fillStyle = s; pen.fillRect(0, y ? h - 36 : 0, w, 36); }
      for (let k = 0; k < 26; k += 1) {
        const [x, y, r] = [hash(k * 3.3) * w, k % 2 ? hash(k * 7.1) ** 3 * h : h - hash(k * 5.9) ** 3 * h, 1.5 + 4.5 * hash(k * 9.7) ** 2];
        pen.fillStyle = '#3A0A0A'; disc(pen, x, y, r + 1.3);
        pen.fillStyle = '#B9A07A'; disc(pen, x + 0.6, y + 0.5, r);
      }
    }) });
    const sleeve = turned([[0.0162, 0.02], [0.0166, 0.0215], [0.0167, 0.026], [0.0167, 0.05], [0.0167, 0.085], [0.0167, 0.112], [0.0166, 0.1165], [0.0162, 0.118]], LOW ? 80 : 120, [0.0225, 0.1155, 20, 0.075]);
    const uv = sleeve.attributes.uv;
    const across = LOW ? 81 : 121;
    for (let k = 0; k < uv.count; k += 1) uv.setXY(k, (k % across) / (across - 1), (sleeve.attributes.position.getY(k) - 0.02) / 0.098);
    put(barrel, sleeve, enamel);
    // The switch: a chrome bed let into the top, and a ribbed slide in its slot.
    const bed = group(barrel, [-0.0158, 0.085, 0], [0, -Math.PI / 2, 0]);
    put(bed, cut(roundRect(0.0135, 0.046, 0.0066), 0.003, 0.0009, 12), chrome);
    put(bed, cut(roundRect(0.0062, 0.024, 0.003), 0.0006, 0.0001, 10), dark, [0, 0.003, 0.0026]);
    const words = canvasTex(128, 256, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      pen.fillStyle = '#2A1210';
      pen.textAlign = 'center';
      pen.font = '700 44px Georgia, serif';
      pen.fillText('ON', w / 2, 44);
      pen.fillText('OFF', w / 2, h - 12);
    });
    put(bed, new THREE.PlaneGeometry(0.0125, 0.04), new THREE.MeshBasicMaterial({ map: words, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0.0015, 0.0031]);
    const knob = group(bed, [0, -0.003, 0.003]);
    const kp = crew(knob);
    const red = mat('#960E16', { rough: 0.28, shine: 0.7 });
    kp.put(red, cut(roundRect(0.0088, 0.0125, 0.0024), 0.0034, 0.0009, 8));
    for (let k = -2; k <= 2; k += 1) kp.put(red, new THREE.CapsuleGeometry(0.0006, 0.0055, 3, 8).rotateZ(Math.PI / 2), [0, k * 0.0021, 0.0035]);
    kp.done();
    // Behind the lens: a silvered bowl, and a bulb no larger than a pea.
    const bowl = mat('#F2F2EE', { rough: 0.08, metal: 1, side: THREE.DoubleSide, shine: 1.1, glow: '#FFC878', power: 0 });
    put(barrel, lathe([[0.0246, 0.185], [0.022, 0.175], [0.0165, 0.1655], [0.009, 0.1595], [0.0035, 0.158]], 40, 2), bowl);
    const bulb = lit('#6A5A44', 1);
    put(barrel, lathe([[0.002, 0.156], [0.0021, 0.161], [0.0034, 0.1645], [0.0034, 0.168], [0.0018, 0.1705], [0, 0.171]], 14, 2), bulb);
    const lens = put(barrel, lathe([[0.0248, 0.1835, 1], [0.0246, 0.1862], [0.019, 0.1888], [0.01, 0.1904], [0, 0.1909]], 40, 2), glass('#F4F2E6', { body: 0.1, edge: 0.7, shine: 1.4 }));
    lens.renderOrder = 4;
    const glare = halo(barrel, '#FFE2AE', 0.13, [0, 0.194, 0], 0);

    ///////////////
    // The queen
    ///////////////
    const piece = group(rig, [QUEEN[0], 0, QUEEN[1]]);
    const box = LOW ? mat('#C98F54', { rough: 0.5 }) : stuffs.oak();
    const carved = lathe(CARVED, 32, 2);
    const lady = crew(piece);
    lady.put(box, carved);
    lady.put(mat('#1E4A34', { rough: 0.95 }), new THREE.CylinderGeometry(0.0139, 0.0139, 0.0012, 40), [0, 0.0006, 0]);
    for (let k = 0; k < 9; k += 1) lady.put(box, new THREE.SphereGeometry(0.0017, 10, 6), [Math.sin((k / 9) * TAU) * 0.0087, 0.0642, Math.cos((k / 9) * TAU) * 0.0087]);
    lady.put(box, new THREE.SphereGeometry(0.0025, 18, 12), [0, 0.0676, 0]);
    lady.done();
    // The lamplight on the side of her that has it.
    const lamplit = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 }, uInk: { value: new THREE.Color(WARM) } },
      vertexShader: 'varying float k; void main() { k = max(0.0, dot(normal, normalize(vec3(-1.0, -0.12, 0.14)))) * (0.55 + 0.45 * smoothstep(0.07, 0.0, position.y)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uK; uniform vec3 uInk; varying float k; void main() { gl_FragColor = vec4(uInk * k * uK, 1.0); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    put(piece, carved, lamplit).raycast = () => {};

    ///////////////
    // The light, and what stands in it
    ///////////////
    let pen = null;
    const lay = canvasTex(Math.round(POOL[1] * S), Math.round(POOL[2] * S), (p) => { pen = p; });
    const poolInk = new THREE.MeshBasicMaterial({ map: lay, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const pool = put(rig, new THREE.PlaneGeometry(POOL[1], POOL[2]).rotateX(-Math.PI / 2), poolInk, [POOL[0] + POOL[1] / 2, 0.0018, 0]);
    pool.raycast = () => {};
    const coneInk = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 }, uInk: { value: new THREE.Color(WARM) } },
      vertexShader: 'varying vec3 n; varying vec3 e; varying float along; void main() { along = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uK; uniform vec3 uInk; varying vec3 n; varying vec3 e; varying float along; void main() { float f = abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(uInk * uK * pow(f, 2.2) * pow(1.0 - along, 2.0), 1.0); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    barrel.updateMatrix();
    const beam = new THREE.CylinderGeometry(0.078, 0.024, 0.27, 32, 5, true).translate(0, 0.327, 0).applyMatrix4(barrel.matrix);
    // It stops at the floor.
    const spots = beam.attributes.position;
    for (let k = 0; k < spots.count; k += 1) spots.setY(k, Math.max(0.002, spots.getY(k)));
    const cone = put(rig, beam, coneInk);
    cone.raycast = () => {};
    cone.renderOrder = 3;
    const dust = motes(barrel, 26, '#FFE6B8');
    // Two small lights in the dark.
    const eyes = [-1, 1].map((k) => {
      const e = group(rig);
      const ball = put(e, new THREE.SphereGeometry(0.0042, 12, 8), lit('#FFE9B0', 1.2));
      ball.raycast = () => {};
      const glow = halo(e, '#FFC766', 0.045, [0, 0, 0], 0.6);
      e.visible = false;
      return { e, k, glow };
    });

    // The shy one: where its feet are, along and across, and how it holds itself.
    const shy = { here: 0, u: 0.17, v: QUEEN[1], tall: 1, wide: 1, lean: 0, up: [0.15, 0.15], bend: [0.2, 0.2], open: 1, look: 0, smile: 0, sit: 0 };
    const state = { on: 0, want: 0, step: 0, round: 0, hum: 0, gaze: 0, since: 0, drawn: -1, stale: true };
    const wobble = spring(1, 17, 0.28);
    const px = (u) => (u - POOL[0]) * S;
    const py = (v) => (v + POOL[2] / 2) * S;

    const drawQueen = (crowned) => {
      const slant = Math.atan2(QUEEN[1], QUEEN[0] - LENS);
      const K = 3.35;
      const wide = (y) => 1.15 + y * 13;
      pen.save();
      pen.translate(px(QUEEN[0] - 0.004), py(QUEEN[1]));
      pen.rotate(slant);
      pen.beginPath();
      const run = CARVED.filter(([, y]) => crowned || y < 0.057);
      run.forEach(([r, y], k) => pen[k ? 'lineTo' : 'moveTo'](y * K * S, -r * wide(y) * S));
      [...run].reverse().forEach(([r, y]) => pen.lineTo(y * K * S, r * wide(y) * S));
      pen.closePath();
      pen.fill();
      if (crowned) {
        for (let k = -2; k <= 2; k += 1) { pen.beginPath(); pen.ellipse((0.0655 - Math.abs(k) * 0.0004) * K * S, k * 0.0043 * 2 * S, 0.0052 * S, 0.0029 * S, 0, 0, TAU); pen.fill(); }
        pen.beginPath(); pen.ellipse(0.0695 * K * S, 0, 0.0085 * S, 0.0052 * S, 0, 0, TAU); pen.fill();
      }
      pen.restore();
    };
    const drawShy = () => {
      const s = shy;
      pen.save();
      pen.translate(px(s.u), py(s.v));
      pen.rotate(0.1 + s.lean);
      pen.scale(0.00158 * S * s.tall, 0.0013 * S * s.wide);
      pen.beginPath();
      // Feet, a pear of a body, a round head with two round ears.
      for (const k of [-1, 1]) { pen.moveTo(12, k * mix(10, 22, s.sit)); pen.ellipse(mix(3, 6, s.sit), k * mix(10, 22, s.sit), mix(5, 7, s.sit), mix(9, 10, s.sit), 0, 0, TAU); }
      pen.fill();
      pen.beginPath();
      pen.moveTo(1, 0);
      pen.bezierCurveTo(0, 27, 28, 32, 48, 17);
      pen.bezierCurveTo(52, 13, 52, 15, 57, 17);
      pen.bezierCurveTo(72, 25, 90, 17, 90, 0);
      pen.bezierCurveTo(90, -17, 72, -25, 57, -17);
      pen.bezierCurveTo(52, -15, 52, -13, 48, -17);
      pen.bezierCurveTo(28, -32, 0, -27, 1, 0);
      pen.fill();
      for (const k of [-1, 1]) { pen.beginPath(); pen.ellipse(88, k * 15, 8, 8.5, 0, 0, TAU); pen.fill(); }
      // Arms: up is 0 for hanging, 1 for straight overhead.
      pen.lineCap = pen.lineJoin = 'round';
      pen.lineWidth = 7.5;
      [-1, 1].forEach((k, i) => {
        const a = s.up[i] * Math.PI;
        const b = a + s.bend[i];
        const [x0, y0] = [43, k * 13];
        const [x1, y1] = [x0 - Math.cos(a) * 19, y0 + k * (Math.sin(a) * 19 + 3)];
        const [x2, y2] = [x1 - Math.cos(b) * 19, y1 + k * Math.sin(b) * 19];
        pen.beginPath(); pen.moveTo(x0, y0); pen.lineTo(x1, y1); pen.lineTo(x2, y2); pen.stroke();
        pen.beginPath(); pen.arc(x2, y2, 5.6, 0, TAU); pen.fill();
      });
      if (state.round % 2) { pen.beginPath(); pen.moveTo(84, -15); [[106, -20], [97, -10], [111, -7], [99, 0], [111, 7], [97, 10], [106, 20], [84, 15]].forEach(([x, y]) => pen.lineTo(x, y)); pen.closePath(); pen.fill(); }
      // Its eyes and its smile are where the light comes through.
      pen.shadowBlur = 0;
      pen.fillStyle = pen.strokeStyle = '#FFE2A8';
      for (const k of [-1, 1]) { pen.beginPath(); pen.ellipse(74, k * 7.5 + s.look * 2.5, Math.max(0.7, 4.6 * s.open), 3.5, 0, 0, TAU); pen.fill(); }
      if (s.smile > 0.05) { pen.lineWidth = 1.8; pen.globalAlpha *= clamp(s.smile); pen.beginPath(); pen.moveTo(65, -6); pen.quadraticCurveTo(65 - 6 * s.smile, 0, 65, 6); pen.stroke(); }
      pen.restore();
    };
    const draw = () => {
      if (!pen) return;
      const [w, h] = [POOL[1] * S, POOL[2] * S];
      pen.globalAlpha = 1;
      pen.shadowBlur = 0;
      pen.fillStyle = '#000000';
      pen.fillRect(0, 0, w, h);
      // The pool: an egg of light, hottest near the lamp, with the bulb's own faint rings in it.
      pen.save();
      pen.translate(w * 0.47, h / 2);
      pen.scale(w * 0.47, h * 0.485);
      const light = pen.createRadialGradient(-0.42, 0, 0, 0, 0, 1);
      for (const [t, c] of [[0, '#FFDFA2'], [0.2, '#E8BC78'], [0.42, '#BE9156'], [0.5, '#C2955A'], [0.68, '#8F6838'], [0.8, '#85602F'], [0.9, '#3E2A12'], [1, '#000000']]) light.addColorStop(t, c);
      pen.fillStyle = light;
      pen.beginPath(); pen.arc(0, 0, 1, 0, TAU); pen.fill();
      pen.restore();
      pen.fillStyle = pen.strokeStyle = '#000000';
      pen.shadowColor = '#000000';
      pen.shadowBlur = 7;
      drawQueen(!(state.round % 2 && shy.here > 0));
      if (shy.here > 0) drawShy();
      pen.shadowBlur = 0;
      lay.needsUpdate = true;
    };

    const slide = (to) => {
      const from = knob.position.y;
      play.go(0.16, (p) => { knob.position.y = mix(from, to, back(p)); });
      sounds.air(1800, { to: 2600, len: 0.1, level: 0.03 });
      sounds.click(0.1, 0.09, 2300);
      sounds.thud(0.105, 0.05, 190);
    };
    const lightOn = () => {
      slide(0.0085);
      play.at(0.12, () => { state.want = 1; state.stale = true; });
      play.go(0.5, (p) => { state.on = p < 0.16 ? 0.7 : p < 0.34 ? 0.12 : p < 0.45 ? 0.8 : p < 0.55 ? 0.4 : mix(0.75, 1, out((p - 0.55) / 0.45)); }, 0.12);
      sounds.tone(3100, { at: 0.13, len: 0.12, level: 0.012 });
      sounds.tone(118, { at: 0.2, len: 1.3, level: 0.018, wave: 'triangle', attack: 0.2 });
    };
    const lightOff = () => {
      slide(-0.003);
      play.go(0.3, (p) => { state.on = (1 - p) ** 2.2; if (p === 1) { state.want = 0; state.on = 0; } }, 0.1);
    };
    // A small voice: two or three notes, hummed.
    const hum = (notes, at, len = 0.17) => notes.forEach((n, k) => sounds.tone(392 * 2 ** (n / 12), { at: at + k * len, to: 392 * 2 ** ((n + 1) / 12), len: len * 1.25, level: 0.045, wave: 'triangle', attack: 0.03, vib: [7, 6] }));

    const comeOut = () => {
      Object.assign(shy, { here: 1, u: 0.17, v: QUEEN[1] - 0.012, tall: 0.92, wide: 0.9, lean: 0, up: [0.12, 0.12], bend: [0.3, 0.3], open: 1, look: 0, smile: 0, sit: 0 });
      // A head round the side of her; then all of it, on tiptoe.
      play.go(0.6, (p) => { shy.v = mix(QUEEN[1] - 0.012, 0.018, ease(p)); shy.lean = 0.2 * ease(p); shy.look = 1; });
      play.go(0.8, (p) => { shy.v = mix(0.018, 0.058, ease(p)); shy.lean = 0.2 * (1 - p) + Math.sin(p * TAU * 2) * 0.07; shy.look = mix(1, -1, ease(p)); }, 1.1);
      for (let k = 0; k < 4; k += 1) sounds.air(700, { at: 1.15 + k * 0.2, len: 0.07, level: 0.025, kind: 'lowpass' });
      // Noticed.
      play.go(0.25, (p) => { shy.open = mix(1, 1.45, back(p)); shy.look = -1 + p; shy.lean = 0; if (p === 1) wobble.push(1.2); }, 2);
      hum([9], 2.02, 0.1);
      // It passes for a queen: arms up for a crown, breath held.
      play.go(0.22, (p) => { const b = back(p); shy.up = [mix(0.12, 0.72, b), mix(0.12, 0.72, b)]; shy.bend = [mix(0.3, 1.1, b), mix(0.3, 1.1, b)]; shy.tall = mix(0.92, 1.14, b); shy.wide = mix(0.9, 0.78, b); shy.open = mix(1.45, 0.05, p); }, 2.45);
      sounds.air(500, { at: 2.45, to: 1500, len: 0.2, level: 0.04 });
      play.go(0.2, (p) => { shy.open = 0.05 + 0.75 * p; }, 3.55);
      play.go(0.5, (p) => { shy.look = Math.sin(p * TAU) * 1.3; }, 3.7);
      play.go(0.4, (p) => { const b = ease(p); shy.up = [mix(0.72, 0.1, b), mix(0.72, 0.62, b)]; shy.bend = [mix(1.1, 0.2, b), mix(1.1, 0.5, b)]; shy.tall = mix(1.14, 1, b); shy.wide = mix(0.78, 1, b); shy.open = mix(0.8, 1, b); shy.smile = b; }, 4.3);
      sounds.air(1300, { at: 4.3, to: 420, len: 0.35, level: 0.035 });
      // And waves.
      play.go(1.9, (p) => { shy.bend = [0.2, 0.5 + Math.sin(p * TAU * 4) * 0.75 * bump(p) ** 0.4]; shy.lean = Math.sin(p * TAU * 2) * 0.06 * bump(p); }, 4.75);
      hum([0, 4, 7], 4.8);
      play.go(0.4, (p) => { shy.up = [0.1, mix(0.62, 0.1, ease(p))]; shy.bend = [0.2, mix(0.5, 0.2, p)]; }, 6.7);
    };
    const warmUp = () => {
      const [u0, v0] = [shy.u, shy.v];
      // Five small steps, stopping once to see that nobody minds.
      play.go(1.9, (p) => {
        const k = p < 0.55 ? ease(p / 0.55) * 0.55 : p < 0.7 ? 0.55 : 0.55 + ease((p - 0.7) / 0.3) * 0.45;
        shy.u = mix(u0, 0.12, k); shy.v = mix(v0, 0.05, k);
        const going = p < 0.55 || p > 0.7;
        shy.lean = going ? Math.sin(p * TAU * 5) * 0.12 : 0;
        shy.look = p > 0.55 && p < 0.7 ? -1.2 : 0;
        shy.up = [0.3, 0.3]; shy.bend = [0.9, 0.9];
        if (p === 1) shy.lean = 0;
      }, 0.1);
      for (const at of [0.25, 0.5, 0.75, 1, 1.55, 1.8]) sounds.air(640, { at, len: 0.06, level: 0.024, kind: 'lowpass' });
      // Warm: hands out to it, eyes shut, and down it sits.
      play.go(0.4, (p) => { const b = back(p); shy.up = [mix(0.3, 0.24, b), mix(0.3, 0.24, b)]; shy.bend = [mix(0.9, -0.85, b), mix(0.9, -0.85, b)]; shy.open = mix(1, 1.35, bump(p)); }, 2.15);
      hum([4, 9], 2.3, 0.2);
      play.go(0.35, (p) => { const b = ease(p); shy.sit = b; shy.tall = mix(1, 0.74, b); shy.wide = mix(1, 1.04, b); if (p === 1) { wobble.push(-2.2); sounds.thud(0, 0.05, 130); } }, 2.9);
      play.go(0.5, (p) => { shy.open = mix(1, 0.1, ease(p)); shy.smile = 1 + 0.5 * p; }, 3.3);
      sounds.air(900, { at: 3.35, to: 300, len: 0.8, level: 0.035, attack: 0.2 });
      hum([0, 2, 4, 7, 4], 4, 0.26);
      play.go(2, (p) => { shy.lean = Math.sin(p * TAU * 2) * 0.08 * bump(p); }, 3.9);
      // Out goes the lamp.
      play.at(6.1, lightOff);
      play.at(6.9, () => { shy.here = 0; state.stale = true; eyes.forEach(({ e }) => { e.visible = true; }); });
      play.go(3.1, (p) => {
        const s = p * 3.1;
        const shut = (at) => 1 - bump((s - at) / 0.2);
        const open = Math.min(ease(clamp(s / 0.25)), shut(0.95), shut(1.25), 1 - ease(clamp((s - 2.6) / 0.16)));
        state.gaze = Math.sin(clamp((s - 1.5) / 0.9) * TAU) * 0.004;
        for (const { e, k, glow } of eyes) {
          e.position.set(0.12 + 0.087, 0.014, 0.059 + k * 0.0095 + state.gaze);
          e.scale.set(1, Math.max(0.04, open), 1);
          glow.material.opacity = 0.55 * open;
          e.visible = p < 1 && open > 0.02;
        }
      }, 7);
      for (const at of [7.95, 8.25, 9.6]) { sounds.tone(1250, { at, to: 900, len: 0.05, level: 0.022 }); }
      play.at(10.15, () => { state.round += 1; });
    };

    return {
      group: g,
      line: () => ['A torch, for counting shadows by', 'One queen, one shadow. Count again', 'It is only shy. The lamp is warm'][state.step],
      click(part, ctx) {
        if (play.busy) return;
        state.since = 0;
        if (state.step === 0) { lightOn(); state.step = 1; }
        else if (state.step === 1) { comeOut(); state.step = 2; ctx?.say?.(state.round % 2 ? 'Her crown has gone somewhere' : 'Two shadows. One queen'); }
        else { warmUp(); state.step = 0; }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = Math.min(dt, 0.1);
        state.since += step;
        // Left burning, it saves its battery.
        if (state.step && !play.busy && state.since > 120) { state.step = 0; lightOff(); play.at(0.5, () => { shy.here = 0; }); }
        const low = ctx.phase === 'launch' || ctx.cloister ? 0.8 + 0.2 * Math.sin(t * 23) * Math.sin(t * 7.1) : 1;
        const k = state.on * (0.985 + 0.015 * Math.sin(t * 31)) * low;
        pool.visible = cone.visible = dust.points.visible = k > 0.002;
        poolInk.color.setScalar(k * 0.95);
        coneInk.uniforms.uK.value = k * 0.2;
        lamplit.uniforms.uK.value = k * 0.5;
        glare.material.opacity = k * 0.8;
        bowl.emissiveIntensity = k * 1.1;
        bulb.color.set('#6A5A44').lerp(new THREE.Color('#FFF2D0'), clamp(k * 1.4)).multiplyScalar(1 + k);
        if (k > 0.002) {
          for (let i = 0; i < dust.n; i += 1) {
            const f = (hash(i * 3.7) + t * 0.011 * (0.5 + hash(i))) % 1;
            const r = (0.02 + 0.045 * f) * Math.sqrt(hash(i * 5.3));
            const a = hash(i * 7.9) * TAU + t * 0.12;
            dust.set(i, Math.cos(a) * r, 0.2 + 0.2 * f, Math.sin(a) * r, 0.0013, k * 0.6 * bump(f));
          }
          dust.done();
        }
        // The shy one breathes, blinks, and follows whoever looks at it.
        const w = wobble.tick(step);
        if (shy.here > 0 && !play.busy) {
          shy.tall = 1 + 0.012 * Math.sin(t * 2.2);
          shy.open = (t * 0.27) % 1 > 0.96 ? 0.1 : 1;
          const c = Math.cos(TURN); const s = Math.sin(TURN);
          shy.look += (clamp((ctx.eye.x * s + ctx.eye.z * c - shy.v) * 2.5, -1, 1) - shy.look) * (1 - Math.exp(-step * 3));
        }
        if ((shy.here > 0 && t - state.drawn > 1 / 40) || state.stale || t < state.drawn) {
          const [tall, wide] = [shy.tall, shy.wide];
          shy.tall *= w; shy.wide *= 2 - w;
          draw();
          Object.assign(shy, { tall, wide });
          state.drawn = t;
          state.stale = false;
        }
      },
    };
  },
};
