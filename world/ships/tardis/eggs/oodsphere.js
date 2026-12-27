// A translation sphere of milk glass, seven centimetres through, sat in the nest of its own white cord
// with the brass jack lying in front. It lends a voice to those who sing instead of speaking. First
// click: it draws breath, warms and holds one long note. Second: three voices, each a light of its own
// in the glass, sing a slow phrase without words and send rings of light over the floor. Third: it
// asks something; its light leans to whoever is there and brightens with every step closer, dims with
// every step away, and ends content (a click answers it at once). While the cloister bell rings it is
// red and only murmurs.
import { THREE, canvasTex, mat, metals, lathe, put, group, shade, clockwork, spring, sounds, dataTex, tiled, cloud, scratch, bar, crew, clamp, mix, ease, bump, out, hash, TAU, LOW } from './craft.js';

const R = 0.035;                                    // the sphere
const UP = 0.0353;                                  // its middle over the floor
const CORD = 0.0026;                                // half the cord's thickness
const REACH = 0.62;                                 // how far the rings go

// Milk glass with three small lamps loose inside it: each shows where the eye's line passes near it,
// through slow veils in the glass.
function milk() {
  const gloss = tiled(dataTex(128, 128, (pen, w, h) => {
    pen.fillStyle = 'rgb(0,120,0)';
    pen.fillRect(0, 0, w, h);
    cloud(pen, w, h, 26, 'rgba(0,225,0,', 0.3, 5);
    for (let k = 0; k < 46; k += 1) scratch(pen, w, h, k, 'rgba(0,240,0,0.4)');
  }));
  const m = mat('#353956', { rough: 0.52, shine: 0.12, glow: '#E6EAFF' });
  m.toneMapped = false;
  if (LOW) return { m, u: null };
  m.roughnessMap = gloss;
  const u = {
    uLamp: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
    uInk: { value: ['#FF9B3D', '#FF5F4A', '#55A8FF'].map((c) => new THREE.Color(c)) },
    uGlow: { value: new THREE.Vector4(0, 0, 0, 0) },
    uTime: { value: 0 },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLamp[3];\nvarying vec3 vLampA;\nvarying vec3 vLampB;\nvarying vec3 vLampC;\nvarying vec3 vOwn;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLampA = (modelViewMatrix * vec4(uLamp[0], 1.0)).xyz;\nvLampB = (modelViewMatrix * vec4(uLamp[1], 1.0)).xyz;\nvLampC = (modelViewMatrix * vec4(uLamp[2], 1.0)).xyz;\nvOwn = position / ' + R.toFixed(4) + ';');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uInk[3];
uniform vec4 uGlow;
uniform float uTime;
varying vec3 vLampA;
varying vec3 vLampB;
varying vec3 vLampC;
varying vec3 vOwn;
float nearTo(vec3 lamp, vec3 ray) { float d = length(cross(lamp, ray)) / ${R.toFixed(4)}; return 0.8 * exp(-d * d * 9.0) + 0.4 * exp(-d * d * 1.6); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= mix(1.0, 0.3, clamp((uGlow.x + uGlow.y + uGlow.z - 0.7) * 1.0, 0.0, 1.0));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 ray = normalize(-vViewPosition);
  vec3 q = vOwn * 2.6 + vec3(0.0, uTime * 0.11, uTime * 0.07);
  q += 0.7 * sin(q.yzx * 1.7 + uTime * 0.13);
  q += 0.45 * sin(q.zxy * 2.9 - uTime * 0.17);
  float veil = 0.8 + 0.2 * sin(q.x * 1.6 + q.y) * sin(q.z * 1.9);
  float facing = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
  vec3 inner = uInk[0] * uGlow.x * nearTo(vLampA, ray) + uInk[1] * uGlow.y * nearTo(vLampB, ray) + uInk[2] * uGlow.z * nearTo(vLampC, ray);
  inner += (uInk[0] * uGlow.x + uInk[1] * uGlow.y + uInk[2] * uGlow.z) * 0.12;
  totalEmissiveRadiance *= mix(0.96, 1.0, facing);
  totalEmissiveRadiance += inner * veil * mix(0.55, 1.0, facing);`);
  };
  m.customProgramCacheKey = () => 'milk-glass';
  return { m, u };
}

// Light lying on the floor: a pool round the sphere, and rings that travel out from it.
function floorLight(parent, half, rings) {
  const u = { uPool: { value: 0 }, uTint: { value: new THREE.Color('#FFB765') }, uRing: { value: Array.from({ length: 8 }, () => new THREE.Vector2(0, 0)) }, uRingInk: { value: Array.from({ length: 8 }, () => new THREE.Color('#FFFFFF')) } };
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: rings
      ? `uniform vec2 uRing[8]; uniform vec3 uRingInk[8]; varying vec2 vAt;
void main() {
  float d = length(vAt); vec3 c = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float wide = 0.003 + uRing[i].x * 0.022;
    float k = (d - uRing[i].x) / wide;
    c += uRingInk[i] * uRing[i].y * 0.62 * (k > 0.0 ? exp(-k * k * 5.0) : 0.72 * exp(-k * k * 0.9) + 0.2 * exp(-k * k * 0.05));
  }
  c *= smoothstep(${half.toFixed(3)}, ${(half * 0.6).toFixed(3)}, d);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`
      : `uniform float uPool; uniform vec3 uTint; varying vec2 vAt;
void main() {
  float d = length(vAt);
  float a = uPool * exp(-d * d * 190.0) * smoothstep(${half.toFixed(3)}, ${(half * 0.5).toFixed(3)}, d);
  gl_FragColor = vec4(uTint * a, 1.0);
  #include <colorspace_fragment>
}`,
  });
  const mesh = put(parent, new THREE.PlaneGeometry(half * 2, half * 2).rotateX(-Math.PI / 2), material, [0, rings ? 0.0018 : 0.0015, 0]);
  mesh.raycast = () => {};
  return { mesh, u };
}

// One sung note: a breath, the note with its slow shake, and a little of the note above it.
function sing(f, at, len, level = 0.04) {
  sounds.tone(f, { at, len, level, attack: len * 0.42, vib: [4.6, f * 0.008] });
  sounds.tone(f * 1.003, { at: at + 0.05, len, level: level * 0.55, attack: len * 0.45, vib: [3.9, f * 0.006] });
  sounds.tone(f * 2, { at: at + 0.04, len: len * 0.9, level: level * 0.2, attack: len * 0.4, vib: [4.6, f * 0.014] });
  sounds.air(f * 2.4, { at, len: len * 0.7, level: level * 0.12, q: 5, attack: len * 0.3 });
}
const note = (s) => 220 * 2 ** (s / 12);
const STEP = 1.35;                                  // one bar of the song
const SONG = [[null, null, 16], [null, 9, 17], [-3, 4, 12], [-5, 2, 11], [-7, 5, 14], [-12, 7, 19]];
const LADDER = [0, 2, 4, 7, 9, 12, 14, 16];         // what it sings as one comes closer

export default {
  id: 'oodsphere',
  line: 'A translator, between sentences',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    shade(g, 0.05, 0.05, 0.8);
    const pool = floorLight(g, 0.19, false);
    const wave = floorLight(g, REACH, true);
    wave.mesh.scale.setScalar(0.05);
    const pile = crew(g);
    // Cloth over rubber, braided, a dark thread going round in it.
    const braid = tiled(canvasTex(64, 64, (pen, w, h) => {
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(0, 0, w, h);
      for (const way of [1, -1]) for (let k = -4; k < 8; k += 1) {
        pen.strokeStyle = k % 4 === 0 && way === 1 ? 'rgba(96,66,38,0.75)' : 'rgba(84,72,58,0.34)';
        pen.lineWidth = k % 4 === 0 && way === 1 ? 5 : 3;
        pen.beginPath();
        pen.moveTo(k * 16, way > 0 ? 0 : h);
        pen.lineTo(k * 16 + w, way > 0 ? h : 0);
        pen.stroke();
      }
    }));
    const cloth = mat('#B5AB9A', { rough: 0.8, shine: 0.7, map: braid });
    const rubber = mat('#A79E8E', { rough: 0.45, shine: 0.7 });
    const woven = (points, segs) => {
      const cord = bar(points, CORD, segs, 8);
      const long = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getLength();
      const uv = cord.attributes.uv;
      let [most, wide] = [1e-6, 1e-6];
      for (let k = 0; k < uv.count; k += 1) { wide = Math.max(wide, uv.getX(k)); most = Math.max(most, uv.getY(k)); }
      for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getX(k) / wide, (uv.getY(k) / most) * Math.round(long / 0.011));
      return cord;
    };
    // The nest under it: a turn on the floor and one lying on top.
    const nest = Array.from({ length: 73 }, (_, k) => {
      const v = 0.75 + (k / 72) * 2.25;
      const a = v * TAU + 3.3;
      const r = v < 1 ? 0.0218 + 0.0057 * ease(clamp((v - 0.8) / 0.2)) : v < 2 ? 0.0275 - 0.0028 * ease(clamp((v - 1.8) / 0.2)) : 0.0247;
      const y = CORD + 0.00435 * ease(clamp((v - 1.8) / 0.2));
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    });
    pile.put(cloth, woven(nest, 72), [0, 0, 0]);
    // The rest of the cord: out of its collar, down behind, round loosely, and off to the jack.
    const [a0, a1] = [2.21, TAU * 2 + 0.12];
    const collar = new THREE.Vector3(Math.sin(a0), 0.1, Math.cos(a0)).normalize();
    const loose = [collar.clone().multiplyScalar(R - 0.001).toArray(), collar.clone().multiplyScalar(R + 0.0075).toArray()].map(([x, y, z]) => [x, y + UP, z]);
    for (let k = 2; k <= 48; k += 1) {
      const v = k / 48;
      const a = mix(a0, a1, v);
      const r = 0.0475 + 0.0095 * v + 0.005 * (1 - ease(clamp(v * 6))) + 0.0011 * Math.sin(a * 3 + 1) * (1 - v);
      const y = mix(UP - 0.003, CORD, ease(clamp(v * 4.5))) + 0.0018 * ease(clamp((v - 0.94) / 0.06));
      loose.push([Math.sin(a) * r, y, Math.cos(a) * r]);
    }
    pile.put(cloth, woven(loose, 90), [0, 0, 0]);
    // The jack, lying where it was unplugged.
    const [end, before] = [new THREE.Vector3(...loose.at(-1)), new THREE.Vector3(...loose.at(-2))];
    const along = end.clone().sub(before).setY(0).normalize();
    const jack = new THREE.Matrix4().compose(end.clone().setY(0.0045), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along), new THREE.Vector3(1, 1, 1));
    const lay = (material, geometry) => pile.lay(material, geometry, jack);
    const brass = metals.brass();
    lay(rubber, lathe([[0, -0.007], [0.0026, -0.007], [0.0029, -0.006], [0.0033, -0.002], [0.0036, 0.0012, 1], [0, 0.0012]], 16, 1));
    for (let k = 0; k < 3; k += 1) lay(rubber, new THREE.TorusGeometry(0.00295 + k * 0.00016, 0.0005, 4, 14).rotateX(Math.PI / 2).translate(0, -0.0056 + k * 0.0016, 0));
    lay(brass, lathe([[0, 0.001], [0.0037, 0.001, 1], [0.0044, 0.0016], [0.0044, 0.003, 1], [0.004, 0.0033, 1], [0.004, 0.0112, 1], [0.0044, 0.0115, 1], [0.0044, 0.0128], [0.0036, 0.0136, 1], [0.0021, 0.0138, 1], [0.0021, 0.0228, 1], [0, 0.0228]], 20, 1));
    for (let k = 0; k < 20; k += 1) { const a = (k / 20) * TAU; lay(brass, new THREE.CylinderGeometry(0.0003, 0.0003, 0.0076, 4, 1, true).translate(Math.sin(a) * 0.00405, 0.00725, Math.cos(a) * 0.00405)); }
    const black = mat('#1C1815', { rough: 0.35 });
    lay(black, new THREE.CylinderGeometry(0.00212, 0.00212, 0.0009, 24).translate(0, 0.0232, 0));
    lay(brass, lathe([[0, 0.0236], [0.0021, 0.0236, 1], [0.0021, 0.0246], [0.0014, 0.0258], [0.0021, 0.0272], [0.0017, 0.0288], [0.0007, 0.0299], [0, 0.03]], 16, 2));
    pile.done();
    // The seam between the milk-glass halves runs at a slant in the nest.
    const ball = group(g, [0, UP, 0]);
    const { m: glassy, u: inside } = milk();
    put(ball, new THREE.SphereGeometry(R, 44, 26), glassy);
    const seam = group(ball, [0, 0, 0], [-0.91, 1.96, 0.2, 'YXZ']);
    const nickel = mat('#687182', { metal: 0.78, rough: 0.39 });
    put(seam, lathe([[R - 0.0004, -0.0015], [R + 0.0006, -0.0015, 1], [R + 0.0011, -0.0011],
      [R + 0.0011, 0.0011], [R + 0.0006, 0.0015, 1], [R - 0.0004, 0.0015]], 64, 1), nickel);
    // Folded ears just above the seam, each with a recessed slotted screw.
    const ears = crew(seam);
    for (const a of [0.26, 1.34, -1.35, Math.PI]) {
      const place = (m, geo, y, distance) => ears.put(m, geo, [Math.sin(a) * distance, y, Math.cos(a) * distance], [0, a, 0]);
      place(nickel, new THREE.BoxGeometry(0.0054, 0.0046, 0.0016), 0.0031, R - 0.0003);
      place(nickel, new THREE.CylinderGeometry(0.0027, 0.0027, 0.0016, 16).rotateX(Math.PI / 2), 0.0053, R - 0.0003);
      place(metals.iron(), new THREE.CylinderGeometry(0.0019, 0.0019, 0.0004, 16).rotateX(Math.PI / 2), 0.005, R + 0.0006);
      place(metals.steel(), new THREE.CylinderGeometry(0.00135, 0.0016, 0.0007, 16).rotateX(Math.PI / 2), 0.005, R + 0.001);
      place(metals.iron(), new THREE.BoxGeometry(0.0026, 0.00042, 0.00014).rotateZ(0.72), 0.005, R + 0.0014);
    }
    ears.done();
    const fitting = put(ball, lathe([[0.007, -0.0014], [0.0074, 0], [0.007, 0.001], [0.0054, 0.002], [0.0043, 0.0026, 1], [0.0043, 0.0056], [0.0038, 0.0062], [0.0025, 0.0062]], 32, 1), nickel, collar.clone().multiplyScalar(R - 0.0004).toArray());
    fitting.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), collar);

    const state = { count: 0, voice: [0, 0, 0], warm: 0, breath: 0, red: 0, ask: null, lean: 0, mutter: 0 };
    const show = [0, 0, 0];
    const rock = spring(0, 15, 0.13);
    const nod = spring(0, 17, 0.16);
    const near = new THREE.Vector3(0, 0, 1);
    const rings = Array.from({ length: 8 }, () => ({ p: 1, power: 0 }));
    let turn = 0;
    const ripple = (ink, power, seconds = 2.6, wait = 0) => {
      turn = (turn + 1) % rings.length;
      const [ring, colour] = [rings[turn], wave.u.uRingInk.value[turn]];
      play.at(wait, () => colour.set(ink));
      play.go(seconds, (p) => { ring.p = p; ring.power = p < 1 ? power * (1 - p) ** 1.6 * clamp(p * 9) : 0; }, wait);
    };
    const INKS = ['#FFB765', '#FF9A6E', '#9FD4FF'];

    const breathe = () => {
      // In, and then the note.
      play.go(0.45, (p) => { state.warm = -0.55 * bump(p * 0.5); });
      sounds.air(900, { to: 1500, len: 0.42, level: 0.02, q: 2, attack: 0.3 });
      play.at(0.45, () => { rock.push(1.1); nod.push(-0.7); });
      play.go(5.2, (p) => { state.breath = p < 1 ? ease(clamp(p * 5)) * (0.72 + 0.28 * Math.sin(p * TAU * 2 - 0.9)) * (1 - ease(clamp((p - 0.7) / 0.3))) : 0; }, 0.45);
      ripple('#FFB765', 0.5, 3, 0.9);
      sounds.tone(110, { at: 0.45, len: 5, level: 0.05, attack: 1.2 });
      sounds.tone(165, { at: 0.7, len: 4.4, level: 0.02, attack: 1.4 });
      sing(440, 0.6, 4.4, 0.05);
    };
    const song = () => {
      play.go(0.4, (p) => { state.warm = -0.4 * bump(p * 0.5); });
      SONG.forEach((bar3, k) => bar3.forEach((s, v) => {
        if (s === null) return;
        const at = 0.4 + k * STEP + (2 - v) * 0.16;
        const long = k === SONG.length - 1 ? 3.2 : 1.75;
        sing(note(s), at, long, [0.05, 0.034, 0.03][v]);
        play.go(long, (p) => { if (p < 1) state.voice[v] = Math.max(state.voice[v], bump(p ** 0.75)); }, at);
        if (v === 2 || k === SONG.length - 1) ripple(INKS[v], v === 2 ? 0.75 : 0.5, 2.9, at + 0.1);
      }));
      play.at(0.4 + 2 * STEP, () => rock.push(0.8));
      play.at(0.4 + 5 * STEP, () => nod.push(0.9));
    };
    const question = () => {
      sing(note(4), 0, 0.6, 0.05);
      sing(note(11), 0.42, 1.1, 0.05);
      nod.push(1.2);
      ripple('#FFD9A0', 0.55, 2, 0.45);
      state.ask = { for: 0, rung: null, held: 0 };
    };
    const content = () => {
      state.ask = null;
      [[-12, 0], [4, 0.1], [7, 0.2], [12, 0.34]].forEach(([s, at]) => sing(note(s), at, 1.9, 0.036));
      play.go(2.4, (p) => { state.breath = p < 1 ? 0.95 * (1 - ease(p)) * (0.75 + 0.25 * Math.cos(p * TAU * 2)) : 0; });
      ripple('#FFB765', 0.8, 2.6, 0.1);
      rock.push(1.3);
      nod.push(-1.2);
    };
    const murmur = () => {
      for (let k = 0; k < 7; k += 1) {
        const at = k * 0.27 + 0.06 * hash(k);
        sounds.tone(98 + 14 * hash(k * 3), { at, to: 90 + 10 * hash(k * 5), len: 0.26, level: 0.05, wave: 'triangle', attack: 0.07, band: 420 });
      }
      play.go(2.1, (p) => { state.mutter = p < 1 ? bump(p) ** 0.5 * (0.5 + 0.5 * Math.abs(Math.sin(p * 11.7))) : 0; });
    };
    return {
      group: g,
      line: (ctx) => (ctx?.cloister ? 'It has gone red. Let it mutter' : ['A translator, between sentences', 'One ball, three voices. Ask it to sing', 'It has a question. Step back, then closer'][state.count % 3]),
      click(part, ctx) {
        if (state.ask) { if (state.ask.for > 1.4) content(); return; }
        if (play.busy) return;
        if (ctx.cloister) { murmur(); return; }
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) breathe();
        if (n === 1) song();
        if (n === 2) { question(); ctx.say?.(ctx.waiting ? String(ctx.waiting).slice(0, 22) + ' has a question too' : 'Warmer, or colder? It will tell you'); }
      },
      frame(t, dt, ctx) {
        const d = Math.min(dt, 0.1);
        state.voice.fill(0);
        play.tick(t);
        const follow = (rate) => 1 - Math.exp(-d * rate);
        // Which way the owner is, and how near over the floor: 0 far off, 1 stood over it.
        const flat = Math.hypot(ctx.eye.x, ctx.eye.z);
        const close = 1 - clamp((flat - 0.35) / 2.3);
        near.set(ctx.eye.x, ctx.eye.y - UP, ctx.eye.z).normalize();
        let asked = 0;
        if (state.ask) {
          const a = state.ask;
          a.for += d;
          const rung = Math.round(close * (LADDER.length - 1));
          a.rung ??= rung;
          if (a.for > 1.4 && rung !== a.rung) { a.rung += Math.sign(rung - a.rung); sing(note(LADDER[a.rung]), 0, 0.8, 0.035); }
          a.held = close > 0.88 ? a.held + d : 0;
          asked = ease(clamp(a.for / 0.8)) * (0.16 + 1.15 * close ** 1.5) * (0.93 + 0.07 * Math.sin(t * 3.1));
          if (a.for > 14 || (a.held > 2.2 && a.for > 5)) content();
        }
        state.lean += ((state.ask ? 1 : 0) - state.lean) * follow(3);
        state.red += ((ctx.cloister ? 1 : 0) - state.red) * follow(2);
        // At rest it sleeps with the lamp low, and breathes; under a sonic it flutters.
        const sleep = 0.42 + 0.07 * Math.sin(t * 0.9) + 0.12 * (ctx.buzz ?? 0) * Math.sin(t * 31);
        const calm = 1 - state.red;
        const want = [
          Math.max(sleep * (1 + state.warm), state.breath * 1.6, state.voice[0] * 0.95, asked) * calm + state.red * (0.62 + 0.08 * Math.sin(t * 1.3) + state.mutter * 0.8),
          state.voice[1] * calm, state.voice[2] * calm,
        ];
        want.forEach((w, k) => { show[k] += (w - show[k]) * follow(11); });
        const all = show[0] + show[1] + show[2];
        const sung = Math.min(1, show[1] + show[2]);
        // A steady cold diffuser gives way to the individual voices and the red alarm.
        const awake = clamp(Math.max(state.breath, state.lean, sung, state.voice[0], state.red));
        if (inside) {
          glassy.emissive.set('#E0E1FF').multiplyScalar(1.02 * (1 - awake));
          const [A, B, C] = inside.uLamp.value;
          // The low voice keeps to the bottom; the other two go round it.
          A.set(0.003 * Math.sin(t * 0.5), -0.004 - 0.011 * sung, 0.003 * Math.cos(t * 0.43)).addScaledVector(near, 0.017 * state.lean);
          B.set(Math.sin(t * 0.8) * 0.018, 0.004 + 0.004 * Math.sin(t * 1.1), Math.cos(t * 0.8) * 0.018);
          C.set(-Math.sin(t * 0.8) * 0.018, 0.012 + 0.004 * Math.cos(t * 0.9), -Math.cos(t * 0.8) * 0.018);
          inside.uGlow.value.set(show[0] * mix(0.34, 1.5, awake), show[1] * 1.6, show[2] * 1.6, 0);
          inside.uTime.value = t % 3600;
          inside.uInk.value[0].set('#DBE6FF').lerp(WARM, awake).lerp(RED, state.red);
        } else glassy.emissive.set('#E6EAFF').lerp(WARM, awake).lerp(COOL, 0.8 * show[2] / (all + 0.01)).lerp(RED, state.red).multiplyScalar(mix(0.96 + 0.16 * all, 0.22 + 0.6 * Math.min(1.2, all), awake));
        pool.u.uPool.value = (0.44 - 0.22 * state.red) * Math.min(1.5, all);
        pool.u.uTint.value.set('#B5C7FF').lerp(WARM, awake).lerp(COOL, clamp(show[2] / (all + 0.01)) * 0.5).lerp(RED, state.red);
        let any = false;
        rings.forEach((r, k) => { any ||= r.power > 0; wave.u.uRing.value[k].set(0.045 + (REACH - 0.09) * out(r.p) * 0.95, r.power); });
        wave.mesh.scale.setScalar(any ? 1 : 0.05);
        // It rocks in its nest, never far.
        rock.tick(d);
        nod.tick(d);
        ball.rotation.set(nod.value * 0.5, 0, rock.value * 0.5);
        ball.position.set(-rock.value * 0.012, UP + Math.abs(rock.value) * 0.002, nod.value * 0.012);
      },
    };
  },
};
const RED = new THREE.Color('#FF3A1E');
const WARM = new THREE.Color('#FFB765');
const COOL = new THREE.Color('#9FD4FF');
