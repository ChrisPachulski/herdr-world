// A letter of folded light: a white cube 6 cm a side, six thick pearly plates engraved with the ship's
// circles, mitred where they meet, a cold glow in the seams. The first click opens it like a paper box
// into a cross, and many voices breathe out of it; the second lifts it and turns it inside out the long
// way, the small cube that was within growing out through the large; the third has it turn to its
// reader and write. While somebody is waiting it hovers a finger over the floor, and says who at a touch.
import { THREE, canvasTex, mat, lit, cut, roundRect, put, group, shade, halo, motes, clockwork, spring, sounds, hash, mix, ease, back, bump, clamp, cloud, gallifreyan, ring, disc, FACE, TAU, LOW } from './craft.js';

const S = 0.06;                                     // a side
const T = 0.0046;                                   // how thick a plate is
const FAR = 2.15;                                   // how far off the eye of the fourth direction stands
const LIGHT = '#A9DCFF';
const SEAM = '#7CCBFF';
const KIND = ['You are doing better than you think', 'All is well. Have some tea', 'Somebody is glad you are here', 'No reply needed. Just hello'];

// The script of the six plates on one sheet, three by two: once cut in pearl, once as light alone.
function plates(glow) {
  return (pen, w, h) => {
    const c = w / 3;
    pen.fillStyle = glow ? '#000000' : '#EFECEA';
    pen.fillRect(0, 0, w, h);
    if (!glow) {
      cloud(pen, w, h, 11, 'rgba(244,160,190,', 0.42, 3);
      cloud(pen, w, h, 12, 'rgba(110,180,240,', 0.46, 8);
      cloud(pen, w, h, 8, 'rgba(250,224,150,', 0.36, 15);
    }
    for (let k = 0; k < 6; k += 1) {
      const [x, y] = [(k % 3 + 0.5) * c, (Math.floor(k / 3) + 0.5) * c];
      const lines = (dx, ink) => {
        gallifreyan(pen, x + dx, y + dx, c * 0.36, ink, k + 2);
        pen.lineWidth = 2;
        ring(pen, x + dx, y + dx, c * 0.405);
        for (let i = 0; i < 48; i += 1) { const a = (i / 48) * TAU; const l = i % 4 ? 0.415 : 0.43; pen.beginPath(); pen.moveTo(x + dx + Math.cos(a) * c * 0.405, y + dx + Math.sin(a) * c * 0.405); pen.lineTo(x + dx + Math.cos(a) * c * l, y + dx + Math.sin(a) * c * l); pen.stroke(); }
        for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ring(pen, x + dx + i * c * 0.4, y + dx + j * c * 0.4, c * 0.035); disc(pen, x + dx + i * c * 0.4, y + dx + j * c * 0.4, c * 0.012); }
      };
      if (glow) lines(0, '#FFFFFF');
      else { lines(1.6, 'rgba(255,255,255,0.95)'); lines(-0.6, 'rgba(38,56,96,0.55)'); lines(0, 'rgba(38,56,96,0.9)'); }
    }
  };
}

// A plate: its outer face toward +z at z = 0, standing on y = 0, its four edges mitred to meet the next.
function plate(k) {
  const g = cut(roundRect(S - 0.0026, S - 0.0026, 0.0022), T, 0.0007, 3);
  const at = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < at.count; i += 1) {
    const z = at.getZ(i) - T;
    const in_ = 1 + (z * 2) / S;
    uv.setXY(i, ((k % 3) + clamp(at.getX(i) / S + 0.5, 0.01, 0.99)) / 3, (1 - Math.floor(k / 3) + clamp(at.getY(i) / S + 0.5, 0.01, 0.99)) / 2);
    at.setXYZ(i, at.getX(i) * in_, at.getY(i) * in_ + S / 2, z);
  }
  g.computeVertexNormals();
  return g;
}

export default {
  id: 'hypercube',
  area: 'console',
  place: 'on the iron gallery over the doors',
  line: 'A letter, folded in more ways than three',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const dark = shade(g, S * 0.62, S * 0.62, 0.7);
    const pool = put(g, new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (pen, w) => { const f = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); f.addColorStop(0, 'rgba(255,255,255,0.8)'); f.addColorStop(0.4, 'rgba(255,255,255,0.25)'); f.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = f; pen.fillRect(0, 0, w, w); }), color: LIGHT, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 0.0016, 0]);
    pool.raycast = () => {};
    const body = group(g, [0, S / 2, 0]);
    const box = group(body, [0, -S / 2, 0]);

    const pearl = mat('#FFFFFF', { rough: 0.2, metal: 0.12, map: canvasTex(768, 512, plates(false)), shine: 0.55, side: THREE.DoubleSide, glow: LIGHT, power: 0.4 });
    pearl.emissiveMap = canvasTex(768, 512, plates(true));
    // Mother of pearl: its tint slides from rose to sea green as it turns to the eye.
    pearl.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n float lean = abs( dot( normalize( normal ), normalize( vViewPosition ) ) );\n diffuseColor.rgb *= 0.91 + 0.14 * cos( 6.2832 * ( lean * 1.7 + vMapUv.x * 0.8 + vMapUv.y * 1.1 + vec3( 0.0, 0.33, 0.62 ) ) );');
    };
    pearl.customProgramCacheKey = () => 'find-pearl';

    // The six plates on their hinges: the floor of the box, four walls, and a lid on the front one.
    const cuts = Array.from({ length: 6 }, (_, k) => plate(k));
    const floor = group(box, [0, 0, S / 2], [Math.PI / 2, 0, 0]);
    floor.rotation.set(Math.PI / 2, 0, 0);
    floor.position.set(0, 0, -S / 2);
    put(floor, cuts[5], pearl);
    const walls = [0, 1, 2, 3].map((k) => {
      const side = group(box, [0, 0, 0], [0, (k * Math.PI) / 2, 0]);
      const hinge = group(side, [0, 0, S / 2]);
      put(hinge, cuts[k], pearl);
      return hinge;
    });
    const lid = group(walls[0], [0, S, 0], [-Math.PI / 2, 0, 0]);
    put(lid, cuts[4], pearl);

    // The light it is folded round, seen in the seams.
    const core = lit(SEAM, 1.25);
    const heart = put(box, new THREE.BoxGeometry(S - 0.0018, S - 0.0018, S - 0.0018), core, [0, S / 2, 0]);
    const orb = put(box, new THREE.SphereGeometry(0.0034, 24, 14), lit('#F2FAFF', 1.2), [0, S / 2, 0]);
    const flare = halo(orb, '#CDE9FF', 0.062, [0, 0, 0], 0);
    // Three fine hoops of light turn about it, a gyroscope with nobody holding the string.
    const hoops = [0.0085, 0.012, 0.0155].map((r, k) => put(orb, new THREE.TorusGeometry(r, 0.00028, 6, 48), core, [0, 0, 0], [k, k * 2, 0]));
    orb.visible = false;
    const aura = halo(body, LIGHT, 0.17, [0, 0, 0], 0.1);
    const N = 70;
    const voices = motes(g, N, '#D6EEFF');

    // The same cube in four directions: every point of it turned through the fourth and its shadow taken.
    const whole = [];
    const lay = (geometry, holder) => { box.updateMatrixWorld(true); const m = new THREE.Matrix4(); m.copy(box.matrixWorld).invert().multiply(holder.matrixWorld); whole.push(geometry.clone().applyMatrix4(m).translate(0, -S / 2, 0)); };
    g.updateMatrixWorld(true);
    lay(cuts[5], floor);
    walls.forEach((w, k) => lay(cuts[k], w));
    lay(cuts[4], lid);
    const flat = (name) => { const a = []; for (const w of whole) { const q = w.index ? w.toNonIndexed() : w; for (const v of q.attributes[name].array) a.push(v); } return new Float32Array(a); };
    const [rest, normals, uvs] = ['position', 'normal', 'uv'].map(flat);
    const H = S / 2;
    const cast = (x, y, z, w, a, to) => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const k = (FAR - 1) / (FAR - (x * s + w * c));
      return to.set((x * c - w * s) * k * H, y * k * H, z * k * H);
    };
    const twins = [0, 1].map(() => {
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage));
      q.setAttribute('normal', new THREE.BufferAttribute(normals.slice(), 3).setUsage(THREE.DynamicDrawUsage));
      q.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      const m = put(body, q, pearl);
      m.frustumCulled = false;
      m.visible = false;
      return m;
    });
    const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0007, 0.0007, 1, 8, 1, true), core, 32);
    rods.frustumCulled = false;
    rods.visible = false;
    body.add(rods);
    const [p0, p1, p2, e1, e2, mid] = Array.from({ length: 6 }, () => new THREE.Vector3());
    const [turn, up, m4, size] = [new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Matrix4(), new THREE.Vector3()];
    // Its thirty-two edges: sixteen corners, joined wherever two differ in one direction only.
    const edges = [];
    for (let i = 0; i < 16; i += 1) for (const bit of [1, 2, 4, 8]) if (!(i & bit)) edges.push([i, i | bit]);
    const through = (a) => {
      twins.forEach((m, n) => {
        const [at, no] = [m.geometry.attributes.position, m.geometry.attributes.normal];
        const b = a - n * Math.PI;
        for (let i = 0; i < rest.length; i += 9) {
          const [A, B, C] = [p0, p1, p2];
          cast(rest[i] / H, rest[i + 1] / H, rest[i + 2] / H, 1, b, A);
          cast(rest[i + 3] / H, rest[i + 4] / H, rest[i + 5] / H, 1, b, B);
          cast(rest[i + 6] / H, rest[i + 7] / H, rest[i + 8] / H, 1, b, C);
          e1.subVectors(B, A); e2.subVectors(C, A); e1.cross(e2).normalize();
          [A, B, C].forEach((v, j) => { at.setXYZ(i / 3 + j, v.x, v.y, v.z); no.setXYZ(i / 3 + j, e1.x, e1.y, e1.z); });
        }
        at.needsUpdate = no.needsUpdate = true;
      });
      edges.forEach(([i, j], k) => {
        const corner = (n, to) => cast(n & 1 ? 0.97 : -0.97, n & 2 ? 0.97 : -0.97, n & 4 ? 0.97 : -0.97, n & 8 ? 1 : -1, a, to);
        corner(i, p0);
        corner(j, p1);
        e1.subVectors(p1, p0);
        const long = e1.length();
        turn.setFromUnitVectors(up, e1.divideScalar(long || 1));
        rods.setMatrixAt(k, m4.compose(mid.addVectors(p0, p1).multiplyScalar(0.5), turn, size.set(1, long, 1)));
      });
      rods.instanceMatrix.needsUpdate = true;
    };

    through(0);

    // What it writes: a line of script over the front plate that turns, sign by sign, into words.
    const page = { words: '', pen: null };
    const sheet = canvasTex(512, 512, (pen) => { page.pen = pen; });
    const ink = new THREE.MeshBasicMaterial({ map: sheet, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.FrontSide });
    const writing = put(walls[0], new THREE.PlaneGeometry(S * 0.95, S * 0.95), ink, [0, S / 2, 0.00025]);
    writing.visible = false;
    writing.raycast = () => {};
    const write = (p) => {
      const pen = page.pen;
      if (!pen) return;
      pen.clearRect(0, 0, 512, 512);
      pen.fillStyle = 'rgba(246,249,253,0.96)';
      pen.beginPath(); pen.arc(256, 256, 236, 0, TAU); pen.fill();
      pen.strokeStyle = '#2C5C93'; pen.lineWidth = 5; ring(pen, 256, 256, 233);
      pen.lineWidth = 2; ring(pen, 256, 256, 221);
      let px = 96;
      let lines = [];
      for (; px > 26; px -= 4) {
        pen.font = '600 ' + px + 'px ' + FACE;
        lines = [''];
        for (const word of page.words.split(' ')) { const l = lines[lines.length - 1]; if (l && (l + ' ' + word).length * px * 0.52 > 380) lines.push(word); else lines[lines.length - 1] = l ? l + ' ' + word : word; }
        // Each line has to fit across the round page at its own height.
        if (lines.every((l, row) => Math.hypot((l.length * px * 0.52) / 2, (Math.abs(row - (lines.length - 1) / 2) + 0.4) * px * 1.14) < 206)) break;
      }
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      const all = lines.join('').length;
      let n = 0;
      lines.forEach((l, row) => {
        const wide = pen.measureText(l)?.width ?? l.length * px * 0.5;
        let x = 256 - wide / 2;
        const y = 256 + (row - (lines.length - 1) / 2) * px * 1.14;
        for (const sign of l) {
          const w = pen.measureText(sign)?.width ?? px * 0.5;
          const k = clamp(p * 1.7 - (n / all) * 0.7);
          if (sign !== ' ') {
            pen.globalAlpha = 1 - ease(clamp(k * 1.6 - 0.5));
            if (pen.globalAlpha > 0.01) { pen.strokeStyle = pen.fillStyle = '#2C5C93'; pen.lineWidth = 3; const r = px * (0.2 + 0.13 * hash(n * 3.1)); ring(pen, x + w / 2, y, r); ring(pen, x + w / 2 + r * 0.4 * Math.cos(n + p * 5), y + r * 0.4 * Math.sin(n + p * 5), r * 0.42); disc(pen, x + w / 2 - r * 0.5 * Math.cos(n * 2), y - r * 0.5 * Math.sin(n * 2), r * 0.16); }
            pen.globalAlpha = ease(clamp(k * 1.8 - 0.8));
            pen.fillStyle = '#163B66';
            pen.fillText(sign, x + w / 2, y);
            pen.globalAlpha = 1;
          }
          x += w;
          n += 1;
        }
      });
      sheet.needsUpdate = true;
    };

    const [day, dusk] = [new THREE.Color('#DCDDE6'), new THREE.Color('#4E5C80')];
    if (LOW) { day.multiplyScalar(2.8); dusk.multiplyScalar(2); }
    const state = { count: 0, told: null, open: 0, inside: 0, lift: 0, face: 0, yaw: 0, pitch: 0, bright: 0, kind: 0 };
    const hover = spring(0, 7, 0.45);
    const tilt = spring(0, 13, 0.16);

    const breathe = (at, len) => {
      [0, 3, 7, 10, 14, 19].forEach((s, k) => {
        const f = 262 * 2 ** (s / 12);
        sounds.tone(f, { at: at + k * 0.17, to: f * (k % 2 ? 1.03 : 0.975), len: len - k * 0.16, level: 0.018, attack: 0.7, vib: [4.2 + k * 0.4, 3 + k] });
        sounds.air(700 + k * 420, { at: at + 0.1 + k * 0.33, to: 1100 + k * 300, len: 0.55, level: 0.022, q: 5, attack: 0.18 });
      });
    };
    // Opened as a paper box is: the lid up, the walls down one after another, the front with its lid last.
    const unfold = () => {
      play.go(6.2, (p) => { const s = p * 6.2; state.open = s < 3.1 ? s / 2.6 : clamp((6.0 - s) / 1.9) ; if (p === 1) { state.open = 0; tilt.push(0.5); } });
      [0.1, 0.62, 0.94, 1.25, 1.56].forEach((at, k) => { sounds.air(2400, { at, to: 1300, len: 0.16, level: 0.035 }); sounds.struck(1180 + k * 160, { at: at + 0.42, of: 'glass', level: 0.02, len: 0.5 }); });
      breathe(0.8, 3.6);
      [4.3, 4.75, 5.0, 5.3, 5.85].forEach((at, k) => sounds.struck(1820 - k * 160, { at, of: 'glass', level: 0.022, len: 0.4 }));
      sounds.click(5.98, 0.05, 2100);
    };
    // Lifted, turned through itself, and set down.
    const invert = () => {
      play.go(5.0, (p) => {
        const s = p * 5;
        state.lift = 0.066 * ease(clamp(s / 0.9)) * (1 - ease(clamp((s - 4.1) / 0.8)) );
        state.inside = p < 1 ? ease(clamp((s - 0.75) / 3.2)) : 0;
        state.yaw = ease(clamp((s - 0.4) / 4.1)) * Math.PI / 2 * (p < 1 ? 1 : 0);
        if (p === 1) { state.lift = 0; tilt.push(1.1); sounds.struck(240, { of: 'wood', level: 0.07, len: 1 }); sounds.struck(1320, { of: 'glass', level: 0.03, len: 0.9 }); }
      });
      sounds.tone(98, { at: 0.1, to: 196, len: 2.6, level: 0.05, wave: 'triangle', attack: 0.6 });
      sounds.tone(392, { at: 0.8, to: 784, len: 1.8, level: 0.022, attack: 0.5, vib: [6, 6] });
      sounds.tone(784, { at: 2.4, to: 392, len: 1.9, level: 0.022, attack: 0.4, vib: [6, 6] });
      sounds.air(500, { at: 0.8, to: 2600, len: 1.7, level: 0.03, attack: 0.8, q: 2 });
      sounds.air(2600, { at: 2.4, to: 400, len: 1.7, level: 0.03, attack: 0.3, q: 2 });
    };
    // Up, round to whoever is reading, and the signs turn into their language.
    const speak = (words, ctx) => {
      page.words = words;
      write(0);
      const eye = ctx.eye ?? new THREE.Vector3(0, 0.2, 0.5);
      const yaw = Math.atan2(eye.x, eye.z);
      const pitch = -clamp(Math.atan2(eye.y - 0.08, Math.hypot(eye.x, eye.z)), -0.5, 1.2);
      play.go(8, (p) => {
        const s = p * 8;
        const k = back(clamp(s / 0.9)) * (1 - ease(clamp((s - 7) / 0.9)));
        state.lift = 0.045 * k;
        state.yaw = yaw * k;
        state.pitch = pitch * k;
        state.face = ease(clamp((s - 0.5) / 0.5)) * (1 - ease(clamp((s - 6.6) / 0.5)));
        if (s > 1 && s < 3.2) write(clamp((s - 1.1) / 1.7));
        if (p === 1) { state.lift = state.yaw = state.pitch = state.face = 0; tilt.push(0.5); sounds.struck(260, { of: 'wood', level: 0.05, len: 1 }); }
      });
      sounds.tone(330, { to: 495, len: 0.8, level: 0.03, attack: 0.2 });
      for (let k = 0; k < Math.min(14, words.length); k += 1) sounds.struck(990 * 2 ** ([0, 2, 4, 7, 9][Math.floor(hash(k * 3.7) * 5)] / 12), { at: 1.2 + k * 0.11, of: 'glass', level: 0.016, len: 0.4 });
    };

    return {
      group: g,
      line: (ctx) => (ctx?.waiting && state.told !== ctx.waiting ? 'It has a message, and it is for you' : ['A letter, folded in more ways than three', 'It opens another way, if you insist', 'It has something to say to you'][state.count % 3]),
      click(part, ctx) {
        if (play.busy) return;
        // A message is not kept waiting behind two tricks.
        const urgent = ctx.waiting && state.told !== ctx.waiting;
        if (urgent) { state.told = ctx.waiting; speak(ctx.waiting + ' is waiting', ctx); return; }
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) unfold();
        if (n === 1) invert();
        if (n === 2) { speak(ctx.waiting ? ctx.waiting + ' is waiting' : KIND[state.kind % KIND.length], ctx); state.kind += 1; }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        if (!ctx.waiting) state.told = null;
        const calls = ctx.waiting && state.told !== ctx.waiting;
        hover.to = calls ? 0.017 + 0.003 * Math.sin(t * 1.9) : 0;
        const high = Math.max(0, hover.tick(dt)) + state.lift;
        const slip = tilt.tick(dt);
        // How far each leaf is down, one a little after another.
        const o = state.open;
        const leaf = (from, long) => back(clamp((o - from) / long));
        lid.rotation.x = -Math.PI / 2 + (Math.PI / 2) * leaf(0, 0.32);
        [0.6, 0.24, 0.48, 0.36].forEach((from, k) => { walls[k].rotation.x = Math.min(Math.PI / 2, (Math.PI / 2) * leaf(from, 0.34)); });
        const wide = clamp(o * 1.4);
        body.position.y = S / 2 + high;
        body.rotation.set(state.pitch + slip * 0.04, state.yaw + (calls ? 0.35 * Math.sin(t * 0.6) : 0) * clamp(high * 60), slip * 0.03, 'YXZ');
        // The light: slow breath at rest, up as it opens or speaks.
        const want = Math.max(calls ? 0.55 + 0.35 * Math.sin(t * 2.4) : 0, wide, bump(state.inside), state.face * 0.5, clamp(ctx.buzz ?? 0));
        state.bright += (want - state.bright) * (1 - Math.exp(-dt * 6));
        const breath = 0.5 + 0.5 * Math.sin(t * 1.1);
        core.color.set(SEAM).multiplyScalar(1.1 + 0.4 * breath + 0.8 * state.bright);
        // Awake, the pearl goes to dusk and the engraving shines out of it.
        const awake = state.bright * (1 - state.face);
        pearl.emissiveIntensity = 0.03 + 0.05 * breath + 1.9 * awake;
        pearl.color.copy(day).lerp(dusk, clamp(awake));
        const turning = state.inside > 0 && state.inside < 1;
        box.visible = !turning;
        for (const m of twins) m.visible = turning;
        rods.visible = turning;
        if (turning) through(state.inside * Math.PI);
        heart.visible = wide < 0.02;
        orb.visible = wide >= 0.02;
        orb.position.y = S / 2 + 0.018 * wide + 0.003 * Math.sin(t * 2.1) * wide;
        orb.scale.setScalar(Math.max(0.001, wide * (1 + 0.06 * Math.sin(t * 7))));
        flare.material.opacity = 0.62 * wide;
        hoops.forEach((h, k) => { h.rotation.x = t * (1.1 + k * 0.4) + k; h.rotation.y = t * (0.9 - k * 0.55); });
        aura.position.y = wide * 0.018;
        aura.scale.setScalar(0.17 + 0.05 * state.bright);
        aura.material.opacity = 0.13 + 0.05 * breath + 0.2 * state.bright * (1 - 0.8 * state.face);
        pool.material.opacity = 0.1 + 0.3 * state.bright;
        pool.position.y = 0.0016;
        dark.material.opacity = 0.7 * (1 - clamp(high * 9, 0, 0.6)) * (1 - 0.75 * wide);
        writing.visible = state.face > 0.01;
        ink.opacity = state.face;
        // The voices go up out of it in a slow turning throng.
        for (let k = 0; k < N; k += 1) {
          const u = (hash(k * 3.3) + t * (0.12 + 0.1 * hash(k))) % 1;
          const a = hash(k * 7.1) * TAU + t * (0.5 + 0.6 * hash(k * 2)) + u * 2;
          const r = mix(0.006, 0.055 * (0.4 + hash(k * 5)), u);
          voices.set(k, Math.sin(a) * r, 0.04 + u * 0.15, Math.cos(a) * r, 0.002 + 0.003 * hash(k * 9), wide * bump(u) * 0.8);
        }
        voices.done();
      },
    };
  },
};
