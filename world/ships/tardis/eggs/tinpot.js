// A clockwork tin toy of 1964: a pepper pot of a tyrant, 11 cm tall, printed in red and gold, its key in
// its back. First click: the key winds, it trundles off and barks. Second: a pencil bars its way; it looks
// at the pencil, at the owner, and floats over, horribly smug. Third: it goes home the long way round the
// pencil, as it could have all along, runs down, and has the last word. One of the six segments hides in it.
import { THREE, canvasTex, mat, metals, lathe, cut, shape, circle, put, group, shade, halo, lit, clockwork, spring, sounds, join, hash, clamp, mix, ease, bump, back, TAU } from './craft.js';
import { hide } from './segments.js';

const HOME = [-0.095, 0.012, 0.55];                 // x, z and the way it faces
const STOP = [0.005, 0.0];
const EDGE = [0.047, 0.0];
const OVER = [0.135, 0.0];

// The print on the tin: red, gold lines, cream panels, scratches through to the metal.
const printed = (panels) => canvasTex(1024, 256, (pen, w, h) => {
  pen.fillStyle = '#A9201A'; pen.fillRect(0, 0, w, h);
  const n = 12;
  if (panels) for (let k = 0; k < n; k += 1) {
    const x = (k / n) * w;
    pen.fillStyle = k % 2 ? '#B8261D' : '#9A1B17'; pen.fillRect(x, 0, w / n, h);
    pen.strokeStyle = '#E3B04B'; pen.lineWidth = 4; pen.strokeRect(x + 7, 14, w / n - 14, h - 28);
    pen.strokeStyle = 'rgba(40,6,4,0.7)'; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, h); pen.stroke();
  }
  pen.fillStyle = '#E3B04B'; pen.fillRect(0, 0, w, 9); pen.fillRect(0, h - 9, w, 9);
  for (let k = 0; k < 70; k += 1) {
    const y = hash(k * 3.3) < 0.6 ? (hash(k) < 0.5 ? hash(k * 7) * 12 : h - hash(k * 7) * 12) : hash(k * 5) * h;
    pen.fillStyle = k % 3 ? '#B9B4A8' : '#6E4A34';
    pen.beginPath(); pen.ellipse(hash(k * 1.7) * w, y, 1 + 5 * hash(k * 9), 1 + 2.5 * hash(k * 11), hash(k) * 3, 0, TAU); pen.fill();
  }
});

export default {
  id: 'tinpot',
  area: 'bedroom',
  place: 'on the writing desk, a pencil lying in its way',
  line: 'Tin. Clockwork. Delusions of grandeur',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const [brass, gold, steel] = [metals.brass(), metals.gold(), metals.steel()];
    const red = mat('#FFFFFF', { rough: 0.3, metal: 0.35, map: printed(true) });
    const plain = mat('#FFFFFF', { rough: 0.28, metal: 0.35, map: printed(false) });
    const black = mat('#2A2220', { rough: 0.45, metal: 0.3 });

    // The pencil: six sided, sharpened, chewed at its other end.
    const pencil = group(g, [0.088, 0.0042, -0.006], [0, 0.12, 0]);
    const along = (geometry, z) => geometry.rotateX(Math.PI / 2).translate(0, 0, z);
    put(pencil, along(new THREE.CylinderGeometry(0.0038, 0.0038, 0.062, 6), 0), mat('#D9A02B', { rough: 0.35 }));
    put(pencil, along(new THREE.CylinderGeometry(0.0011, 0.0037, 0.011, 24), 0.0365), mat('#E0BC8A', { rough: 0.8 }));
    put(pencil, along(new THREE.CylinderGeometry(0.0002, 0.0011, 0.004, 16), 0.044), black);
    put(pencil, along(new THREE.CylinderGeometry(0.004, 0.004, 0.009, 32), -0.0345), brass);
    put(pencil, along(new THREE.SphereGeometry(0.0037, 24, 14).scale(1, 1.4, 1), -0.039), mat('#C7776C', { rough: 0.9 }));
    shade(g, 0.006, 0.042, 0.55, [0.088, -0.004]);

    const under = shade(g, 0.034, 0.036, 0.75);
    const toy = group(g);
    const body = group(toy);
    // Bumper, skirt, waist, slatted collar.
    put(body, lathe([[0, 0.002], [0.030, 0.002, 1], [0.0325, 0.0035], [0.033, 0.007], [0.0315, 0.0105, 1], [0.029, 0.011]], 36), black);
    put(body, lathe([[0.0305, 0.0105, 1], [0.0285, 0.024], [0.0245, 0.043], [0.0215, 0.055, 1]], 36, 2), red);
    put(body, lathe([[0.0215, 0.0548, 1], [0.0232, 0.0556], [0.0232, 0.0578], [0.0212, 0.0586, 1], [0.0212, 0.071, 1], [0.0222, 0.0718], [0.0215, 0.0738], [0.0178, 0.0746, 1]], 36, 2), plain);
    const balls = [];
    const slats = [];
    for (let k = 0; k < 12; k += 1) {
      const a = ((k + 0.5) / 12) * TAU;
      for (let j = 0; j < 3; j += 1) {
        const y = 0.0185 + j * 0.0125;
        const r = mix(0.0296, 0.0229, (y - 0.0185) / 0.0305);
        balls.push(new THREE.SphereGeometry(0.0037 - j * 0.0004, 10, 6).translate(Math.sin(a) * r, y, Math.cos(a) * r));
      }
    }
    for (let k = 0; k < 20; k += 1) { const a = (k / 20) * TAU; if (Math.abs(Math.sin(a / 2)) > 0.42) slats.push(new THREE.CapsuleGeometry(0.0011, 0.0092, 2, 6).translate(Math.sin(a) * 0.0216, 0.0648, Math.cos(a) * 0.0216)); }
    put(body, join(balls), gold);
    put(body, join(slats), gold);
    // The seam down its back, its tabs folded over.
    put(body, join([0.02, 0.034, 0.047].map((y) => new THREE.CapsuleGeometry(0.0011, 0.004, 4, 10).rotateZ(Math.PI / 2).translate(0, y, -mix(0.0296, 0.0232, (y - 0.02) / 0.03)))), steel);
    // Arms: a whisk and a plunger, each in a ball.
    const arm = (x) => { const a = group(body, [x, 0.0625, 0.0205]); put(a, new THREE.SphereGeometry(0.0046, 20, 12), brass); put(a, new THREE.CylinderGeometry(0.0011, 0.0011, 0.022, 16).rotateX(Math.PI / 2).translate(0, 0, 0.013), steel); return a; };
    const [whisk, plunger] = [arm(-0.0085), arm(0.0085)];
    put(whisk, join([0, 1, 2].map((k) => new THREE.TorusGeometry(0.0034, 0.0004, 5, 20).scale(1, 1.9, 1).rotateX(Math.PI / 2).rotateZ((k / 3) * Math.PI).translate(0, 0, 0.0295))), steel);
    put(plunger, lathe([[0, 0], [0.0018, 0, 1], [0.0022, 0.002], [0.0058, 0.0058], [0.0062, 0.0072], [0.005, 0.0068], [0.001, 0.003]], 36).rotateX(Math.PI / 2).translate(0, 0, 0.0235), mat('#7A2E22', { rough: 0.7, side: THREE.DoubleSide }));
    // The head turns on its collar; the eye nods on its stalk.
    const head = group(body, [0, 0.0744, 0]);
    put(head, lathe([[0.0165, 0, 1], [0.0165, 0.004, 1], [0.0205, 0.0046], [0.0208, 0.0062], [0.0202, 0.0072, 1], [0.0196, 0.015], [0.0155, 0.0235], [0.008, 0.0286], [0, 0.0298]], 40, 2), plain);
    put(head, new THREE.TorusGeometry(0.0203, 0.0008, 6, 40).rotateX(Math.PI / 2).translate(0, 0.0074, 0), gold);
    const lamp = lit('#FFB45A', 0.35);
    for (const x of [-1, 1]) { put(head, new THREE.CylinderGeometry(0.0026, 0.003, 0.003, 24), brass, [x * 0.0105, 0.0262, 0], [0, 0, -x * 0.5]); put(head, new THREE.SphereGeometry(0.0024, 24, 14), lamp, [x * 0.0116, 0.0284, 0]); }
    const glow = halo(head, '#FFB45A', 0.05, [0, 0.03, 0.002], 0);
    const eye = group(head, [0, 0.0165, 0.0165]);
    put(eye, new THREE.SphereGeometry(0.0042, 20, 12), brass);
    put(eye, new THREE.CylinderGeometry(0.0012, 0.0012, 0.017, 16).rotateX(Math.PI / 2).translate(0, 0, 0.0095), steel);
    put(eye, new THREE.SphereGeometry(0.0048, 20, 12).translate(0, 0, 0.0195), gold);
    put(eye, new THREE.SphereGeometry(0.0034, 20, 12).scale(1, 1, 0.6).translate(0, 0, 0.0232), mat('#F4EBD6', { rough: 0.2 }));
    put(eye, new THREE.SphereGeometry(0.0018, 20, 12).scale(1, 1, 0.5).translate(0, 0, 0.0249), black);
    // The key in its back.
    const key = group(body, [0, 0.036, -0.0262]);
    put(key, new THREE.CylinderGeometry(0.0016, 0.0016, 0.013, 20).rotateX(Math.PI / 2).translate(0, 0, -0.005), brass);
    const bow = new THREE.Shape(); bow.absellipse(0, 0, 0.0125, 0.0062, 0, TAU);
    put(key, cut(shape(bow, [circle(0.0032, 0.0066), circle(0.0032, -0.0066)]), 0.0022, 0.0005, 20), brass, [0, 0, -0.0135]);

    const hidden = hide(5, toy, [0, 0.05, 0.03]);
    const state = { n: 0, x: HOME[0], z: HOME[1], yaw: HOME[2], y: 0, run: 0, bark: 0, droop: 0, look: 0, down: 0 };
    const [nod, sway, turn] = [spring(0, 14, 0.3), spring(0, 17, 0.22), spring(0, 9, 0.6)];
    // A tin bark, all on one note.
    const bark = (wait, beats, pitch = 233, slow = 1) => { for (let k = 0; k < beats; k += 1) play.at(wait + k * 0.2 * slow, () => { state.bark = 1; nod.push(1.6); sounds.tone(pitch, { len: 0.15 * slow, level: 0.05, wave: 'sawtooth', band: 1500, q: 5, vib: [31, 26] }); sounds.struck(920, { of: 'tin', len: 0.3, level: 0.012 }); }); };
    const drive = (seconds, wait, path, pace = ease) => play.go(seconds, (p) => { path(pace(p)); state.run = p < 1 ? 1 : 0; if (p === 1) sway.push(1.2); }, wait);
    return {
      group: g,
      line: () => ['Tin. Clockwork. Delusions of grandeur', 'It has met a pencil. This may take a while', 'Insufferable. And nearly run down'][state.n % 3],
      click(part, ctx) {
        if (hidden.click(ctx) || play.busy || hidden.busy) return;
        const n = state.n % 3;
        state.n += 1;
        if (n === 0) {
          state.down = 0;
          play.go(1.1, (p) => { key.rotation.z = -Math.floor(p * 10 + ease((p * 10) % 1)) * 0.63; state.droop = 1 - ease(p); });
          sounds.ratchet(11, 0.1, { level: 0.045 });
          play.go(0.35, (p) => { state.yaw = mix(HOME[2], Math.PI / 2, back(p)); }, 1.15);
          drive(1.9, 1.5, (p) => { state.x = mix(HOME[0], STOP[0], p); state.z = mix(HOME[1], STOP[1], p); });
          sounds.ratchet(38, 0.05, { at: 1.5, level: 0.014, f: 1900 });
          play.go(0.4, (p) => { state.yaw = mix(Math.PI / 2, 0.75, back(p)); }, 3.5);
          bark(3.9, 4);
        } else if (n === 1) {
          play.go(0.3, (p) => { state.yaw = mix(0.75, Math.PI / 2, ease(p)); });
          drive(0.7, 0.3, (p) => { state.x = mix(STOP[0], EDGE[0], p); }, (p) => p * p);
          play.at(1, () => { sway.push(-5); sounds.struck(760, { of: 'tin', len: 0.4, level: 0.05 }); });
          play.go(0.4, (p) => { state.droop = 0.75 * ease(p); }, 1.4);
          play.go(0.4, (p) => { state.droop = 0.75 * (1 - ease(p)); state.look = ease(p); }, 2.5);
          play.go(0.4, (p) => { state.look = 1 - ease(p); }, 3.7);
          play.at(4, () => { sounds.tone(150, { to: 620, len: 1.1, level: 0.04, wave: 'triangle', attack: 0.2, vib: [22, 9] }); sounds.air(700, { to: 2400, len: 1.6, level: 0.025, attack: 0.3 }); });
          play.go(1, (p) => { state.y = 0.03 * back(p); }, 4.1);
          play.go(1.8, (p) => { state.x = mix(EDGE[0], OVER[0], ease(p)); state.look = 0.8 * bump(p); }, 5);
          play.go(0.6, (p) => { state.y = 0.03 * (1 - ease(p)); if (p === 1) { sway.push(2.5); sounds.struck(610, { of: 'tin', len: 0.4, level: 0.05 }); } }, 6.8);
          play.go(0.5, (p) => { state.yaw = mix(Math.PI / 2, 0.2, back(p)); }, 7.5);
          bark(8, 2);
        } else {
          // Home, round the pencil's point, slower and slower.
          drive(6.5, 0, (p) => {
            const a = p * Math.PI;
            const x = mix(OVER[0], HOME[0], (1 - Math.cos(a)) / 2);
            const z = mix(OVER[1], HOME[1], p) + 0.092 * Math.sin(a);
            const way = Math.atan2(x - state.x, z - state.z);
            if (Math.hypot(x - state.x, z - state.z) > 1e-6) state.yaw += Math.atan2(Math.sin(way - state.yaw), Math.cos(way - state.yaw)) * 0.2;
            [state.x, state.z] = [x, z];
            state.down = p;
          }, (p) => 1 - (1 - p) ** 2.2);
          sounds.ratchet(34, 0.05, { level: 0.02, f: 1800, more: 1.075 });
          play.go(0.9, (p) => { const from = state.yaw; state.yaw = mix(from, HOME[2], ease(p)); }, 6.5);
          play.go(2.4, (p) => { state.droop = ease(p); }, 5.6);
          bark(8.5, 1, 150, 2.6);
        }
      },
      frame(t, dt, ctx) {
        const step = Math.min(dt, 0.1);
        play.tick(t);
        hidden.frame(t, dt, ctx);
        toy.position.set(state.x, state.y + (state.y > 0.002 ? Math.sin(t * 5) * 0.0012 : 0), state.z);
        under.position.x = state.x; under.position.z = state.z;
        under.material.opacity = 0.75 - state.y * 14;
        toy.rotation.y = state.yaw;
        const buzz = state.run * (1 - 0.8 * state.down);
        body.rotation.z = sway.tick(step) * 0.05 + buzz * Math.sin(t * 34) * 0.012;
        body.rotation.x = -state.y * 4;
        if (state.run) key.rotation.z += step * 5 * (1 - 0.85 * state.down);
        // It looks at the owner when it wants a witness, and a little always.
        const at = Math.atan2(ctx.eye.x - state.x, ctx.eye.z - state.z) - state.yaw;
        const want = Math.atan2(Math.sin(at), Math.cos(at));
        const awake = state.n % 3 === 0 && !play.busy ? 0 : 0.3;
        turn.to = clamp(want, -2, 2) * Math.max(state.look, play.busy ? 0 : awake) + state.run * Math.sin(t * 4) * 0.45 * (1 - state.down);
        head.rotation.y = turn.tick(step);
        eye.rotation.x = state.droop * 0.62 - state.look * 0.4 + nod.tick(step) * 0.12;
        state.bark *= Math.exp(-step * 9);
        lamp.color.set('#FFB45A').multiplyScalar(0.35 + 1.6 * state.bark);
        glow.material.opacity = 0.7 * state.bark;
        whisk.rotation.x = -0.08 + 0.2 * state.bark + buzz * Math.sin(t * 13) * 0.08;
        plunger.rotation.x = 0.04 - 0.16 * state.bark - buzz * Math.sin(t * 11) * 0.08;
      },
    };
  },
};
