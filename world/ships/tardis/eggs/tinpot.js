// A clockwork tin toy of 1964: a pepper pot of a tyrant, 11 cm tall, in worn bronze
// with a scowl over its eye and two medals it gave itself, its key in its back. First click: the key winds,
// it wakes, trundles off and barks. Second: a pencil bars its way; it looks at the pencil, at the owner, and
// floats over with its wheels hanging and its eye half shut, horribly smug. Third: it goes home the long way
// round the pencil, as it could have all along, runs down, and has the last word. One of the six segments
// hides in it.
import { THREE, canvasTex, mat, metals, lathe, cut, shape, circle, put, group, shade, halo, lit, clockwork, spring, sounds, weld, hash, clamp, mix, ease, bump, back, TAU } from './craft.js';
import { hide } from './segments.js';

const HOME = [-0.095, 0.012, 0.55];                 // x, z and the way it faces
const STOP = [0.005, 0.0];
const EDGE = [0.047, 0.0];
const OVER = [0.135, 0.0];

// Where the paint has gone: bare tin with a dark lip, thickest along the edges.
const chips = (pen, w, h, count, seed) => {
  for (let k = 0; k < count; k += 1) {
    const r = (n) => hash(k * n + seed);
    const [x, y, size] = [r(1.7) * w, r(3.3) < 0.75 ? (r(5.1) < 0.5 ? r(7.3) * 9 : h - r(7.3) * 9) : r(5.9) * h, 2 + 8 * r(9.1) ** 2];
    for (const [ink, grow] of [['#4A2E17', 1.6], ['#C09A66', 0]]) {
      pen.fillStyle = ink; pen.beginPath();
      for (let j = 0; j < 7; j += 1) { const a = (j / 7) * TAU; const d = (size + grow) * (0.55 + 0.6 * hash(k * 13 + j + seed)); pen[j ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d * 0.8); }
      pen.fill();
    }
  }
};
// The skirt is pressed flat between folds. Shade the sockets into the metal.
const SIDES = 12;
const HEM = 0.011;
const WAIST = 0.055;
const ROWS = [0.017, 0.0275, 0.038, 0.0485];
const skirtPrint = () => canvasTex(1024, 256, (pen, w, h) => {
  const wide = w / SIDES;
  for (let k = 0; k < SIDES; k += 1) {
    const x = k * wide;
    const g = pen.createLinearGradient(x, 0, x + wide, 0);
    g.addColorStop(0, '#53351A');
    g.addColorStop(0.045, '#C08A50');
    g.addColorStop(0.14, '#A47040');
    g.addColorStop(0.89, '#8F6036');
    g.addColorStop(1, '#4E3118');
    pen.fillStyle = g;
    pen.fillRect(x, 0, wide + 1, h);
    for (const y of ROWS) {
      const cx = x + wide / 2;
      const cy = h * (WAIST - y) / (WAIST - HEM);
      const shade = pen.createRadialGradient(cx, cy, 12, cx, cy, 33);
      shade.addColorStop(0, 'rgba(40,22,10,0.8)');
      shade.addColorStop(1, 'rgba(40,22,10,0)');
      pen.fillStyle = shade;
      pen.fillRect(cx - 33, cy - 33, 66, 66);
    }
  }
  chips(pen, w, h, 46, 3);
});
// A spun dome with a riveted band and the toy's painted scowl.
const domePrint = () => canvasTex(1024, 256, (pen, w, h) => {
  pen.fillStyle = '#AC7843'; pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5E3D20'; pen.fillRect(0, h - 44, w, 44);
  pen.fillStyle = '#C6965A';
  for (let k = 0; k < 32; k += 1) { pen.beginPath(); pen.arc(((k + 0.5) / 32) * w, h - 25, 5.5, 0, TAU); pen.fill(); }
  chips(pen, w, h, 26, 11);
  for (const [x, way] of [[0, 1], [w, -1]]) for (const [ink, thick] of [['#D0A468', 19], ['#1D1915', 13]]) {
    pen.strokeStyle = ink; pen.lineWidth = thick; pen.lineCap = 'round';
    pen.beginPath(); pen.moveTo(x + way * 30, 146); pen.quadraticCurveTo(x + way * 70, 112, x + way * 112, 120); pen.stroke();
  }
});
const collarPrint = () => canvasTex(512, 64, (pen, w, h) => { pen.fillStyle = '#80552E'; pen.fillRect(0, 0, w, h); chips(pen, w, h, 24, 29); });
// The pencil: its paint with a maker's stamp and tooth marks, and the scallops a sharpener leaves.
const pencilPrint = () => canvasTex(256, 384, (pen, w, h) => {
  pen.fillStyle = '#C27E14'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 6; k += 1) {
    pen.fillStyle = 'rgba(70,30,0,0.35)'; pen.fillRect((k / 6) * w - 1.5, 0, 3, h);
    pen.save(); pen.translate(((k + 0.5) / 6) * w, h * 0.45); pen.rotate(-Math.PI / 2); pen.fillStyle = '#3E1E08'; pen.font = 'bold 25px Georgia, serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    if (k % 2) pen.fillText('DESK  No. 2  HB', 0, 0);
    pen.restore();
  }
  for (let k = 0; k < 16; k += 1) { pen.fillStyle = k % 2 ? '#7A4A18' : '#E8C890'; pen.beginPath(); pen.ellipse(hash(k * 3) * w, h - 25 - 62 * hash(k * 7), 12, 4, 0.3 * hash(k), 0, TAU); pen.fill(); }
});
const pointPrint = () => canvasTex(256, 64, (pen, w, h) => {
  pen.fillStyle = '#C99A62'; pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(110,60,20,0.35)'; for (let k = 0; k < 30; k += 1) { pen.beginPath(); pen.moveTo(hash(k) * w, 0); pen.lineTo(hash(k) * w + 4, h); pen.stroke(); }
  pen.fillStyle = '#C27E14'; for (let k = 0; k < 6; k += 1) { pen.beginPath(); pen.ellipse(((k + 0.5) / 6) * w, h, w / 12, 22, 0, 0, TAU); pen.fill(); }
});

const BELLY = [[0.033, HEM], [0.024, WAIST]];
const girth = (y) => mix(BELLY[0][0], BELLY[1][0], (y - HEM) / (WAIST - HEM));
const lean = Math.atan2(girth(HEM) - girth(WAIST), WAIST - HEM);
const pressed = (profile) => {
  const g = lathe(profile, SIDES, 1).toNonIndexed();
  g.computeVertexNormals();
  return g;
};

export default {
  id: 'tinpot',
  line: 'Tin. Clockwork. Delusions of grandeur',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const [brass, steel] = [metals.oldBrass(), metals.steel()];
    const bronze = mat('#AE8040', { rough: 0.42, metal: 0.8, shine: 0.7 });
    const skirt = mat('#A29C78', { rough: 0.5, metal: 0.55, shine: 0.85, map: skirtPrint() });
    const plain = mat('#A29C78', { rough: 0.5, metal: 0.55, shine: 0.85, map: collarPrint() });
    const crown = mat('#ACA480', { rough: 0.44, metal: 0.58, shine: 0.9, map: domePrint() });
    const base = mat('#4C3E26', { rough: 0.5, metal: 0.55, shine: 0.8 });
    const black = mat('#2A2220', { rough: 0.45, metal: 0.3 });

    // The pencil: six sided, sharpened, chewed at its other end.
    const pencil = group(g, [0.088, 0.0042, -0.006], [0, 0.12, 0]);
    const along = (geometry, z) => geometry.rotateX(Math.PI / 2).translate(0, 0, z);
    const six = new THREE.CylinderGeometry(0.004, 0.004, 0.062, 6).toNonIndexed(); six.computeVertexNormals();
    put(pencil, along(six, 0), mat('#FFFFFF', { rough: 0.35, map: pencilPrint() }));
    put(pencil, along(new THREE.CylinderGeometry(0.0011, 0.0039, 0.0125, 24), 0.03725), mat('#FFFFFF', { rough: 0.75, map: pointPrint() }));
    put(pencil, along(new THREE.CylinderGeometry(0.0002, 0.0011, 0.004, 16), 0.0455), black);
    put(pencil, along(new THREE.CylinderGeometry(0.004, 0.004, 0.009, 32), -0.0345), metals.brass());
    put(pencil, along(new THREE.SphereGeometry(0.0037, 20, 8).scale(1, 1.4, 1), -0.039), mat('#C7776C', { rough: 0.9 }));
    shade(g, 0.006, 0.042, 0.55, [0.088, -0.004]);

    const under = shade(g, 0.034, 0.036, 0.75);
    const toy = group(g);
    const body = group(toy);
    // Bumper, belly, waist, slatted collar.
    put(body, pressed([[0, 0.003], [0.0405, 0.003], [0.0415, 0.004], [0.0415, 0.009], [0.038, 0.011], [0.032, 0.011]]), base);
    put(body, pressed([[0.039, 0.0105], [0.038, 0.0113], [0.033, 0.0118]]), plain);
    put(body, pressed(BELLY), skirt);
    put(body, lathe([[0.0235, 0.0545, 1], [0.0252, 0.0556], [0.0252, 0.0578], [0.0228, 0.0588, 1], [0.0228, 0.0705, 1], [0.0244, 0.0714], [0.0238, 0.0738], [0.0185, 0.0748, 1]], 40, 2), plain);
    const studs = [];
    const face = Math.cos(Math.PI / SIDES);
    for (let k = 0; k < SIDES; k += 1) for (const y of ROWS) {
      studs.push(new THREE.SphereGeometry(0.00395, 14, 4, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2 - lean).translate(0, y, girth(y) * face - 0.0002).rotateY(((k + 0.5) / SIDES) * TAU));
    }
    for (const y of [0.0567, 0.0726]) studs.push(new THREE.TorusGeometry(y < 0.06 ? 0.0252 : 0.0242, 0.0006, 4, 36).rotateX(Math.PI / 2).translate(0, y, 0));
    // The grille it barks through, between its arms.
    for (const y of [0.0612, 0.0637, 0.0662, 0.0687]) studs.push(new THREE.TorusGeometry(0.0229, 0.0006, 4, 7, 0.5).rotateZ(Math.PI / 2 - 0.25).rotateX(Math.PI / 2).translate(0, y, 0));
    for (let k = 0; k < 18; k += 1) { const a = (k / 18) * TAU; if (Math.abs(Math.sin(a / 2)) > 0.45) studs.push(new THREE.CapsuleGeometry(0.0014, 0.0088, 2, 6).translate(0, 0.0646, 0.0228).rotateY(a)); }
    put(body, weld(studs), bronze);
    // Two halves of tin meet at its sides, tabs of one folded through the other.
    const seams = [];
    for (const side of [-1, 1]) {
      seams.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(BELLY.map(([r, y]) => new THREE.Vector3(side * (r + 0.0001), y, 0))), 12, 0.0006, 5));
      for (const y of [0.0245, 0.036, 0.047]) seams.push(new THREE.CapsuleGeometry(0.0011, 0.0036, 2, 6).rotateX(Math.PI / 2).rotateZ(side * lean).translate(side * (girth(y) + 0.0004), y, 0.0012));
    }
    put(body, weld(seams), brass);
    // The medals it gave itself.
    const pin = (geometry, a) => geometry.scale(0.62, 0.62, 1).rotateX(-lean).translate(0, 0.0478, girth(0.0478) - 0.00015).rotateY(a);
    put(body, weld([-0.065, 0.065].map((a) => pin(new THREE.CylinderGeometry(0.0023, 0.0023, 0.0008, 24).rotateX(Math.PI / 2).translate(0, -0.0012, 0), a))), brass);
    put(body, weld([-0.065, 0.065].map((a) => pin(new THREE.CapsuleGeometry(0.0013, 0.0016, 2, 8).scale(1, 1, 0.4).translate(0, 0.0026, 0), a))), mat('#2E5A7C', { rough: 0.7 }));
    // Two wheels under the hem, that hang when there is nothing under them.
    const wheels = [-1, 1].map((x) => { const w = group(body, [x * 0.019, 0.0062, 0]); put(w, new THREE.CylinderGeometry(0.0062, 0.0062, 0.0036, 28).rotateZ(Math.PI / 2), mat('#3A3230', { rough: 0.8 })); put(w, weld([0, 1, 2, 3].map((k) => new THREE.CylinderGeometry(0.0009, 0.0009, 0.0042, 8).rotateZ(Math.PI / 2).translate(0, 0.0036 * Math.sin(k * TAU / 4), 0.0036 * Math.cos(k * TAU / 4)))), brass); return w; });
    // Arms: a whisk and a plunger, each in a ball.
    const arm = (x) => { const a = group(body, [x, 0.0635, 0.0205]); put(a, new THREE.SphereGeometry(0.005, 18, 9), brass); put(a, new THREE.CylinderGeometry(0.0012, 0.0012, 0.022, 12).rotateX(Math.PI / 2).translate(0, 0, 0.013), steel); return a; };
    const [whisk, plunger] = [arm(-0.0115), arm(0.0115)];
    [whisk.rotation.y, plunger.rotation.y] = [-0.22, 0.22];
    put(whisk, weld([0, 1, 2].map((k) => new THREE.TorusGeometry(0.0042, 0.00045, 4, 18).scale(1, 1.8, 1).rotateX(Math.PI / 2).rotateZ((k / 3) * Math.PI).translate(0, 0, 0.0305))), steel);
    put(plunger, lathe([[0, 0], [0.0018, 0, 1], [0.0024, 0.002], [0.0064, 0.006], [0.0069, 0.0076], [0.0058, 0.0072], [0.001, 0.003]], 32, 2).rotateX(Math.PI / 2).translate(0, 0, 0.0235), mat('#282422', { rough: 0.7, side: THREE.DoubleSide }));
    // The head turns on its collar; the eye nods on its stalk.
    const head = group(body, [0, 0.0744, 0]);
    put(head, lathe([[0.0175, 0, 1], [0.0175, 0.003, 1], [0.0232, 0.0038], [0.0236, 0.0052], [0.0228, 0.0064, 1]], 44, 2), black);
    const dome = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI / 2; return [0.0226 * Math.cos(a) ** 0.86, 0.0064 + 0.0265 * Math.sin(a)]; });
    put(head, lathe(dome, 44, 1), crown);
    put(head, new THREE.TorusGeometry(0.0232, 0.0008, 5, 40).rotateX(Math.PI / 2).translate(0, 0.0064, 0), bronze);
    const lamp = mat('#F0A040', { rough: 0.12, glow: '#FF9A30', power: 0.35 });
    const ears = (geometry, up) => weld([-1, 1].map((x) => geometry().translate(0, up, 0).rotateZ(-x * 0.62).translate(x * 0.0135, 0.0262, 0)));
    put(head, ears(() => lathe([[0.0022, 0, 1], [0.0026, 0.002], [0.004, 0.0034], [0.0041, 0.0042], [0.003, 0.0043, 1]], 24, 1), 0), brass);
    put(head, ears(() => new THREE.SphereGeometry(0.0032, 18, 6, 0, TAU, 0, Math.PI / 2).scale(1, 1.25, 1), 0.0041), lamp);
    const glow = halo(head, '#FFB45A', 0.05, [0, 0.03, 0.002], 0);
    const eye = group(head, [0, 0.0165, 0.0195]);
    put(eye, new THREE.SphereGeometry(0.0046, 18, 9), brass);
    put(eye, weld([new THREE.CylinderGeometry(0.0013, 0.0013, 0.015, 12).rotateX(Math.PI / 2).translate(0, 0, 0.0085), ...[0.007, 0.0095, 0.012].map((z) => new THREE.TorusGeometry(0.0021, 0.0006, 4, 14).translate(0, 0, z))]), steel);
    // The eye itself, and the tin lid that tells its mood.
    const cap = (r, wide, x = 0, y = 0) => new THREE.SphereGeometry(r, 24, 5, 0, TAU, 0, wide).rotateX(Math.PI / 2).rotateY(x).rotateX(-y);
    const ball = group(eye, [0, 0, 0.0205]);
    put(ball, weld([new THREE.SphereGeometry(0.006, 24, 12), cap(0.00625, 0.11, 0.2, 0.22)]), mat('#F4EBD6', { rough: 0.18 }));
    put(ball, cap(0.00607, 0.66), mat('#C4801E', { rough: 0.2 }));
    put(ball, cap(0.00614, 0.38), mat('#120C0A', { rough: 0.12 }));
    const lid = put(ball, new THREE.SphereGeometry(0.0067, 28, 8, 0, TAU, 0, Math.PI / 2), mat('#A47040', { rough: 0.42, metal: 0.55, side: THREE.DoubleSide }));
    put(lid, new THREE.TorusGeometry(0.0067, 0.0004, 4, 24).rotateX(Math.PI / 2), bronze);
    // The key in its back.
    const key = group(body, [0, 0.036, -0.0312]);
    put(key, new THREE.CylinderGeometry(0.0016, 0.0016, 0.018, 20).rotateX(Math.PI / 2).translate(0, 0, -0.003), brass);
    const bow = new THREE.Shape(); for (let k = 0; k <= 32; k += 1) { const a = (k / 32) * TAU; const r = 0.0052 + 0.0098 * Math.abs(Math.cos(a)) ** 1.6; bow[k ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); };
    put(key, cut(shape(bow, [circle(0.0029, 0.0088), circle(0.0029, -0.0088)]), 0.0026, 0.0005, 9), brass, [0, 0, -0.0135]);

    // The underside lights only while airborne. The glow follows the wheels
    // across the desk while the blue rim and the white ports tilt with the toy.
    const engine = group(body);
    const rim = pressed([[0.036, 0.0028], [0.0395, 0.0028], [0.0395, 0.0032]]);
    put(engine, rim, lit('#565CFF', 1.6));
    const ports = [new THREE.CylinderGeometry(0.013, 0.013, 0.001, 24).translate(0, 0.0023, 0)];
    for (let k = 0; k < 8; k += 1) ports.push(new THREE.CylinderGeometry(0.0036, 0.0036, 0.001, 12).translate(0, 0.0023, 0.029).rotateY(k * TAU / 8));
    put(engine, weld(ports), lit('#DAEDFF', 1.5));
    const flare = halo(engine, '#595BFF', 0.16, [0, -0.004, 0]);
    engine.visible = false;
    const lift = put(g, new THREE.PlaneGeometry(0.12, 0.12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#536BFF', map: glow.material.map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), [0, 0.0012, 0]);
    const hidden = hide(5, toy, [0, 0.05, 0.03]);
    const state = { n: 0, x: HOME[0], z: HOME[1], yaw: HOME[2], y: 0, run: 0, bark: 0, droop: 0.7, look: 0, down: 0, smug: 0, roll: 0 };
    const [nod, sway, turn, blink] = [spring(0, 14, 0.3), spring(0, 17, 0.22), spring(0, 9, 0.6), spring(0.35, 16, 0.6)];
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
          play.go(1.1, (p) => { key.rotation.z = -Math.floor(p * 10 + ease((p * 10) % 1)) * 0.63; state.droop = Math.min(state.droop, 1 - ease(p)); });
          for (let k = 1; k < 11; k += 1) play.at(k * 0.1, () => sway.push(k % 2 ? 0.7 : -0.7));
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
          play.go(0.5, (p) => { state.smug = ease(p); }, 4.3);
          play.go(1, (p) => { state.y = 0.03 * back(p); }, 4.1);
          play.go(1.8, (p) => { state.x = mix(EDGE[0], OVER[0], ease(p)); state.look = 0.9 * Math.min(1, 1.6 * bump(p)); }, 5);
          play.go(0.6, (p) => { state.y = 0.03 * (1 - ease(p)); if (p === 1) { sway.push(2.5); sounds.struck(610, { of: 'tin', len: 0.4, level: 0.05 }); } }, 6.8);
          play.go(0.5, (p) => { state.yaw = mix(Math.PI / 2, 0.2, back(p)); }, 7.5);
          bark(8, 2);
          play.go(0.5, (p) => { state.smug = 1 - ease(p); }, 9.2);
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
        body.rotation.x = -state.y * 5;
        // The wheels turn as it goes, and hang and idle in the air.
        state.roll += step * (state.run * 9 * (1 - 0.85 * state.down) + clamp(state.y * 40) * 3);
        for (const w of wheels) { w.rotation.x = state.roll; w.position.y = 0.0062 - 0.0055 * clamp(state.y * 60); }
        lift.position.x = state.x; lift.position.z = state.z;
        const flying = clamp(state.y * 34);
        engine.visible = flying > 0.02;
        flare.material.opacity = 0.85 * flying;
        lift.material.opacity = flying;
        // Its lid: shut when run down, half shut when pleased with itself, wide when it barks.
        // Run down, it still opens the eye a crack now and then to see who is there.
        const peek = !play.busy && state.droop > 0.5 && t % 8 > 6.6 ? 1 : 0;
        blink.to = mix(-0.95, 0.08, state.droop) - 0.7 * peek + 0.85 * state.smug - 0.4 * state.bark + (t % 4.7 < 0.12 ? 0.9 : 0);
        lid.rotation.x = clamp(blink.tick(step), -1.3, 1);
        if (state.run) key.rotation.z += step * 5 * (1 - 0.85 * state.down);
        // It looks at the owner when it wants a witness, and a little always.
        const at = Math.atan2(ctx.eye.x - state.x, ctx.eye.z - state.z) - state.yaw;
        const want = Math.atan2(Math.sin(at), Math.cos(at));
        const awake = state.n % 3 === 0 && !play.busy ? 0 : 0.3;
        turn.to = clamp(want, -2, 2) * Math.max(state.look, play.busy ? 0 : peek ? 0.8 : awake) + state.run * Math.sin(t * 4) * 0.45 * (1 - state.down);
        head.rotation.y = turn.tick(step);
        eye.rotation.x = state.droop * 0.45 - state.look * 0.4 + nod.tick(step) * 0.12;
        state.bark *= Math.exp(-step * 9);
        lamp.emissiveIntensity = 0.35 + 2.6 * state.bark;
        glow.material.opacity = 0.7 * state.bark;
        whisk.rotation.x = -0.08 + 0.2 * state.bark + buzz * Math.sin(t * 13) * 0.08;
        plunger.rotation.x = 0.04 - 0.16 * state.bark - buzz * Math.sin(t * 11) * 0.08;
      },
    };
  },
};
