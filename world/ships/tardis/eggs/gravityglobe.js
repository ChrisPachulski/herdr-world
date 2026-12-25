// The gravity globe: a ribbed glass and brass lamp the size of a small melon that burns a private sun
// and does not care for the floor. It sleeps in a cup, a hinged carrying ring shut over it.
// Click 1: the ring drops back, it hisses, floats up to the eye and lights, its cage thrown round it in
// bars of light. Click 2: it keeps the owner company, a little ahead and to one side. Click 3: it
// yawns, drifts home nodding, and the ring shuts over it. Left alone it takes itself to bed inside
// forty seconds. Each waking it burns as another sort of star.
import { THREE, canvasTex, clamp, mix, ease, bump, out, hash, TAU, LOW, bar, crew, lathe, cloud, scratch, put, group, shade, halo, motes, spring, clockwork, sounds, mat, worn, metals, glass, lit } from './craft.js';

const R = 0.066;                    // the glass
const HOME = 0.1;                   // how high its middle lies in the cup
const HINGE = 0.0325;
const OPEN = -1.79;                 // the ring laid back until its top touches down
const LEASH = 2.4;                  // it never goes further from its cup
const BED = 30;                     // seconds up before it must turn for home
const STARS = [['#FFC25E', '#FFF0C4'], ['#8FC4FF', '#EDF6FF'], ['#FF8650', '#FFD9A6']];

// What gets out between the bars: the same cage for the air round the globe and the floor under it.
// Both are cut small and spread out as they are drawn, so the find's own size stays true.
const BARS = `
  float cage(vec3 d) {
    float gap = smoothstep(0.22, 0.72, abs(cos(4.0 * atan(d.x, d.z))));
    float up = abs(d.y);
    return gap * smoothstep(0.05, 0.17, up) * (1.0 - smoothstep(0.82, 0.96, up)) ;
  }`;
const beams = (vertex, fragment, uniforms) => new THREE.ShaderMaterial({
  uniforms: { uInk: { value: new THREE.Color('#FFC25E') }, uK: { value: 0 }, ...uniforms },
  vertexShader: vertex,
  fragmentShader: 'uniform vec3 uInk; uniform float uK; varying vec3 vWay;' + BARS + fragment,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
});

export default {
  id: 'gravityglobe', area: 'corridor', place: 'on the upper landing, at the head of the stair',
  line: 'A gravity globe. Up is more of a habit',
  build() {
    const g = new THREE.Group();
    const [brass, old, gold, bronze] = [metals.brass(), metals.oldBrass(), metals.gold(), worn('#5E3D1C', 0.3, 0.96, 1.4)];
    shade(g, 0.062, 0.062, 0.75);
    // The stand: a weighted foot, a waist and a cup lined with felt.
    const still = crew(g);
    still.put(bronze, lathe([[0.046, 0.0005, 1], [0.049, 0.0005, 1], [0.0515, 0.003], [0.051, 0.008], [0.047, 0.0105, 1], [0.0455, 0.0125, 1], [0.04, 0.0128], [0.034, 0.0165], [0.0305, 0.0172, 1], [0.0305, 0.0188, 1], [0.0255, 0.0195], [0.0225, 0.0225], [0.026, 0.027], [0.0335, 0.034], [0.0372, 0.0405, 1], [0.0372, 0.0425, 1], [0.0352, 0.0428, 1], [0.0325, 0.0375, 1]], 44, 1), [0, 0, 0]);
    still.put(brass, new THREE.TorusGeometry(0.0364, 0.0014, 8, 40).rotateX(Math.PI / 2), [0, 0.0424, 0]);
    still.put(brass, new THREE.TorusGeometry(0.0478, 0.0011, 6, 40).rotateX(Math.PI / 2), [0, 0.0108, 0]);
    for (const s of [-1, 1]) {
      still.put(old, new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 20).rotateZ(Math.PI / 2), [s * 0.0355, HINGE, 0]);
      still.put(gold, new THREE.SphereGeometry(0.0032, 16, 8).scale(0.5, 1, 1), [s * 0.0434, HINGE, 0]);
    }
    still.done();
    put(g, lathe([[0.0325, 0.0381], [0.02, 0.0291], [0, 0.0256]], 40, 3), mat('#5A1E22', { rough: 0.95, side: THREE.DoubleSide }));
    // The carrying ring, on its two hinges.
    const hoop = group(g, [0, HINGE, 0]);
    const loop = crew(hoop);
    const from = -Math.PI / 3;
    loop.put(brass, bar(Array.from({ length: 25 }, (_, k) => { const a = from + (k / 24) * (Math.PI * 5) / 3; return [Math.cos(a) * 0.078, HOME - HINGE + Math.sin(a) * 0.078, 0]; }), 0.0021, 44, 8), [0, 0, 0]);
    for (const s of [-1, 1]) loop.put(brass, new THREE.CylinderGeometry(0.0046, 0.0046, 0.0034, 20).rotateZ(Math.PI / 2), [s * 0.0395, 0, 0]);
    loop.put(brass, new THREE.TorusGeometry(0.0085, 0.0017, 8, 28), [0, HOME - HINGE + 0.0875, 0]);
    loop.put(gold, new THREE.SphereGeometry(0.0036, 16, 10), [0, HOME - HINGE + 0.0785, 0]);
    loop.done();

    // The globe: eight ribs, a crown and a vent, and the maker's band about its middle.
    const globe = group(g, [0, HOME, 0]);
    const cage = crew(globe);
    for (let k = 0; k < 8; k += 1) {
      const a = ((k + 0.5) / 8) * TAU;
      cage.put(brass, bar(Array.from({ length: 9 }, (_, i) => { const b = mix(-1.36, 1.36, i / 8); return [0, Math.sin(b) * 0.0676, Math.cos(b) * 0.0676]; }), 0.0016, 20, 6), [0, 0, 0], [0, a, 0]);
      for (const s of [-1, 1]) cage.put(gold, new THREE.SphereGeometry(0.0019, 6, 4), [Math.sin(a) * 0.0668, s * 0.0106, Math.cos(a) * 0.0668]);
    }
    cage.put(brass, lathe([[0.0175, 0.0635, 1], [0.0185, 0.0652], [0.0165, 0.0672], [0.0105, 0.069], [0.006, 0.0702, 1], [0.0052, 0.0715], [0.0068, 0.0735], [0.0055, 0.0755], [0, 0.0762]], 28, 2), [0, 0, 0]);
    cage.put(old, lathe([[0, -0.0732], [0.0075, -0.0728], [0.0095, -0.0705, 1], [0.0155, -0.0678], [0.0188, -0.065], [0.0175, -0.0632, 1]], 32, 2), [0, 0, 0]);
    for (const y of [-0.0066, 0.0066]) cage.put(brass, new THREE.TorusGeometry(0.0698, 0.0011, 6, 52).rotateX(Math.PI / 2), [0, y, 0]);
    for (const s of [-1, 1]) cage.put(old, new THREE.CylinderGeometry(s > 0 ? 0.0186 : 0.0166, s > 0 ? 0.0166 : 0.0186, 0.0016, 32), [0, s * 0.0632, 0]);
    // The wick the sun sits on, from pole to pole.
    cage.put(old, new THREE.CylinderGeometry(0.0009, 0.0016, 0.044, 10), [0, 0.043, 0]);
    cage.put(old, new THREE.CylinderGeometry(0.0016, 0.0009, 0.044, 10), [0, -0.043, 0]);
    for (const s of [-1, 1]) cage.put(gold, new THREE.TorusGeometry(0.0125, 0.0008, 6, 28).rotateX(Math.PI / 2), [0, s * 0.0195, 0]);
    cage.done();
    const words = canvasTex(2048, 80, (pen, w, h) => {
      pen.fillStyle = '#F2CD84';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 9, 'rgba(70,40,12,', 0.28, 5);
      for (let k = 0; k < 60; k += 1) scratch(pen, w, h, k, 'rgba(255,236,190,0.22)');
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      for (const x of [0, 0.5, 1]) {
        for (const [dy, ink] of [[1.5, 'rgba(255,240,200,0.75)'], [0, '#2E1A08']]) {
          pen.fillStyle = ink;
          pen.font = '700 45px Georgia, serif';
          pen.fillText('GRAVITY GLOBE', x * w, h / 2 + 2 + dy);
          pen.font = 'italic 600 30px Georgia, serif';
          pen.fillText('This way up, mostly', (x + 0.25) * w, h / 2 + 1 + dy);
        }
        for (const d of [-0.118, 0.118]) { pen.save(); pen.translate((x + d) * w, h / 2); pen.rotate(Math.PI / 4); pen.fillRect(-7, -7, 14, 14); pen.restore(); }
      }
    });
    put(globe, new THREE.CylinderGeometry(0.0699, 0.0699, 0.0128, 52, 1, true), mat('#FFFFFF', { rough: 0.36, metal: 0.62, map: words, shine: 1.7 }));
    put(globe, new THREE.CylinderGeometry(0.0693, 0.0693, 0.0128, 52, 1, true), mat('#7A5526', { rough: 0.4, metal: 0.85, side: THREE.BackSide }));
    // Its sun: grained and spotted, asleep a low ember.
    const grain = canvasTex(256, 128, (pen, w, h) => {
      pen.fillStyle = '#F4F0EA';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 18, 'rgba(120,84,66,', 0.6, 8);
      for (let k = 0; k < 220; k += 1) { pen.fillStyle = hash(k) > 0.2 ? 'rgba(255,255,255,0.4)' : 'rgba(96,60,44,0.35)'; pen.beginPath(); pen.ellipse(hash(k * 3.3) * w, hash(k * 5.9) * h, 2 + 9 * hash(k * 2.1), 0.7 + 1.6 * hash(k * 4.1), 0.5 * (hash(k * 6.7) - 0.5), 0, TAU); pen.fill(); }
    });
    const fire = lit('#FFFFFF', 1, { map: grain, transparent: true, depthWrite: false });      // so its own glare lies over it
    const sun = put(globe, new THREE.SphereGeometry(0.0185, 32, 20), fire);
    const near = halo(globe, '#FFC25E', 0.16, [0, 0, 0], 0);
    near.renderOrder = 1;
    const wide = halo(globe, '#FFC25E', 0.16, [0, 0, 0], 0);
    const pane = put(globe, new THREE.SphereGeometry(R, 40, 22), glass('#FFF4E0', { body: 0.04, edge: 0.55, shine: 1.2 }));
    pane.renderOrder = 3;
    // The bars of light: a slice of the air through its middle, and the pool below.
    const air = beams('varying vec3 vWay; varying vec2 vAt; void main() { vAt = position.xy * 10.0; vWay = transpose(mat3(modelViewMatrix)) * vec3(vAt, 0.0); vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * (c + vec4(vAt, 0.0, 0.0)); }',
      'varying vec2 vAt; void main() { float r = length(vAt); float k = cage(normalize(vWay)) * smoothstep(0.055, 0.069, r) * exp(-(r - 0.07) * 7.0) * (1.0 - smoothstep(0.3, 0.42, r)); gl_FragColor = vec4(uInk, k * uK);\n#include <colorspace_fragment>\n }');
    const rays = put(globe, new THREE.PlaneGeometry(0.086, 0.086), air);
    const turnBack = new THREE.Matrix3();
    const pool = beams('varying vec3 vWay; varying vec2 vAt; uniform vec3 uLamp; void main() { vec3 p = position * vec3(12.0, 1.0, 12.0); vAt = p.xz; vWay = p + vec3(0.0, 0.0022, 0.0) - uLamp; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      'varying vec2 vAt; uniform mat3 uTurn; void main() { vec3 d = normalize(vWay); float k = cage(uTurn * d) * (1.0 - smoothstep(0.25, 0.62, length(vAt))) * -d.y; gl_FragColor = vec4(uInk, k * uK);\n#include <colorspace_fragment>\n }',
      { uLamp: { value: new THREE.Vector3(0, HOME, 0) }, uTurn: { value: turnBack } });
    const floor = put(g, new THREE.CircleGeometry(0.05, 40).rotateX(-Math.PI / 2), pool, [0, 0.0022, 0]);
    for (const m of [rays, floor]) { m.raycast = () => {}; m.frustumCulled = false; m.visible = false; }
    rays.renderOrder = 2;
    // What it breathes out at the vent.
    const N = 26;
    const steam = motes(g, N, '#E6DED2', { additive: false });
    let puff = 9;

    const play = clockwork();
    const ring = spring(0, 11, 0.42);
    const glow = spring(0.05, 6, 0.55);
    const swell = spring(0, 9, 0.35);
    const lean = [spring(0, 7, 0.3), spring(0, 7, 0.3)];
    const at = new THREE.Vector3(0, HOME, 0);
    const go = new THREE.Vector3();
    const want = new THREE.Vector3();
    const side = new THREE.Vector3();
    const [tint, white, ink] = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
    let mode = 'asleep';
    let [since, woke, waking, yaw, tall, hand, hurry, shy, count] = [0, 0, false, 0, 1.5, 1, 1, 0, 0];
    const turnTo = (name) => { mode = name; since = 0; };
    const chirp = (list, level = 0.03) => list.forEach((n, k) => sounds.tone(520 * 2 ** (n / 12), { at: k * 0.11, len: 0.2, level, to: 540 * 2 ** (n / 12), attack: 0.02 }));

    const wake = (ctx) => {
      count += 1;
      hurry = 1;
      waking = true;
      tall = clamp(ctx.eye.y - 0.1, 0.9, 1.5);
      ring.to = OPEN;
      sounds.click(0, 0.05, 2400);
      sounds.struck(620, { at: 0.36, of: 'tin', level: 0.045, len: 0.8 });
      sounds.air(5200, { at: 0.3, to: 1800, len: 1.5, level: 0.06, q: 0.7, attack: 0.05 });
      sounds.tone(82, { at: 0.55, to: 164, len: 2.2, level: 0.06, wave: 'triangle', attack: 0.6 });
      sounds.tone(246, { at: 1.5, to: 330, len: 1.8, level: 0.03, attack: 0.5, vib: [5, 3] });
      play.at(0.32, () => { puff = 0; swell.push(-1.4); });
      play.at(0.62, () => { waking = false; turnTo('up'); go.set(0, 0.25, 0); lean[0].push(1.1); lean[1].push(-0.8); });
      play.at(1.15, () => { glow.to = 1; swell.push(1.6); });
    };
    // The yawn: a long breath in, wide in the middle, and most of its light let go with it.
    const yawn = () => {
      turnTo('yawn');
      sounds.tone(300, { to: 390, len: 0.55, level: 0.035, attack: 0.2 });
      sounds.tone(390, { at: 0.5, to: 150, len: 1.1, level: 0.045, attack: 0.1, vib: [4, 5] });
      sounds.air(900, { at: 0.5, to: 380, len: 1.1, level: 0.03, attack: 0.2 });
    };
    return {
      group: g,
      line: () => ({ asleep: count ? 'It has dozed off. Click softly' : 'A gravity globe. Up is more of a habit', up: 'It would quite like to come with you', follow: 'It has adopted you. Bedtime is a click away' }[mode] ?? 'Shh. It thinks it is still awake'),
      click(part, ctx) {
        if (waking) return;
        if (mode === 'asleep') wake(ctx);
        else if (mode === 'up') {
          if (since < 0.9) return;
          turnTo('follow');
          hand = at.x * ctx.facing.z - at.z * ctx.facing.x > ctx.eye.x * ctx.facing.z - ctx.eye.z * ctx.facing.x ? -1 : 1;
          chirp([[0, 7, 12], [7, 4, 12], [0, 3, 10]][(count - 1) % 3]);
          swell.push(2);
          lean[1].push(2.4);
        } else if (mode === 'follow') yawn();
        else hurry = 1.8;                       // sent to bed twice, it gets a move on
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const d = Math.min(dt, 0.05);
        since += d * (mode === 'yawn' || mode === 'home' || mode === 'sink' ? hurry : 1);
        if (mode === 'asleep') woke = t;
        const away = Math.hypot(ctx.eye.x, ctx.eye.z);
        if ((mode === 'up' || mode === 'follow') && (t - woke > BED || away > 4.2 || (mode === 'up' && since > 20) || (mode === 'follow' && since > 18))) yawn();
        // Where it would like to be.
        let pull = mode === 'up' ? mix(1.5, 3, clamp(since / 1.8)) : 3.2;
        if (mode === 'up') tall += (clamp(ctx.eye.y - 0.1, 0.9, 1.5) - tall) * (1 - Math.exp(-d * 1.5));
        if (mode === 'yawn') tall = mix(tall, at.y, 1 - Math.exp(-d * 6));
        if (mode === 'up' || mode === 'yawn') want.set(mode === 'yawn' ? at.x : 0, tall + 0.022 * Math.sin(t * 1.3), mode === 'yawn' ? at.z : 0);
        if (mode === 'follow') {
          side.set(ctx.facing.x, 0, ctx.facing.z);
          if (side.lengthSq() < 1e-4) side.set(0, 0, -1);
          side.normalize();
          want.set(ctx.eye.x + side.x * 0.76 - side.z * 0.25 * hand, clamp(ctx.eye.y - 0.12, 0.3, 1.7) + 0.035 * Math.sin(t * 1.9), ctx.eye.z + side.z * 0.76 + side.x * 0.25 * hand);
          const far = Math.hypot(want.x, want.z);
          if (far > LEASH) { want.x *= LEASH / far; want.z *= LEASH / far; }
          pull = 2.6;
        }
        if (mode === 'home') { want.set(0, Math.max(0.5, tall * 0.8), 0); pull = 3.4 * hurry; if (Math.hypot(at.x, at.z) < 0.012 || since > 3.2) { turnTo('sink'); tall = at.y; } }
        if (mode === 'yawn' && since > 1.5) turnTo('home');
        if (mode === 'sink') {
          // Down, nodding: twice it drops off, and twice it catches itself.
          const p = clamp(since / 2.5);
          const nod = 0.07 * bump(clamp((p - 0.3) / 0.16)) + 0.045 * bump(clamp((p - 0.6) / 0.14));
          at.x *= Math.exp(-d * 6);
          at.z *= Math.exp(-d * 6);
          at.y = mix(tall, HOME, ease(p)) + nod * (1 - p);
          go.set(0, 0, 0);
          lean[0].to = 0.22 * bump(clamp((p - 0.12) / 0.75)) * (1 + Math.sin(p * 22) * 0.6);
          if (p === 1) {
            at.set(0, HOME, 0);
            turnTo('shut');
            lean[0].to = 0;
            swell.push(-1.2);
            puff = 0.35;
            sounds.thud(0, 0.08, 130);
            sounds.air(2600, { len: 0.35, to: 1200, level: 0.03 });
            ring.to = 0;
            sounds.click(0.32, 0.06, 2100);
            sounds.struck(930, { at: 0.33, of: 'tin', level: 0.04, len: 0.7 });
          }
        } else if (mode !== 'asleep' && mode !== 'shut') {
          go.addScaledVector(side.copy(want).sub(at), pull * pull * d).multiplyScalar(Math.exp(-2 * 0.72 * pull * d));
          if (go.length() > 1.9) go.setLength(1.9);
          at.addScaledVector(go, d);
        }
        if (mode === 'shut' && since > 1.1) { turnTo('asleep'); glow.to = 0.05; }
        // Its light: it breathes, it swells with the yawn, stared at from close by it blushes, and asleep
        // it winks when somebody is waiting for the owner.
        const drowsy = { yawn: 0.95 - 0.6 * ease(clamp((since - 0.5) / 1)), home: 0.35, sink: 0.35 - 0.22 * clamp(since / 2.5), shut: 0.1 }[mode];
        if (drowsy !== undefined) glow.to = drowsy;
        side.copy(at).sub(ctx.eye);
        const stared = mode === 'follow' && side.length() < 1.3 && side.normalize().dot(ctx.facing) > 0.965;
        shy += ((stared ? 1 : 0) - shy) * (1 - Math.exp(-d * 1.6));
        const light = Math.max(0, glow.tick(d)) * (1 + 0.03 * Math.sin(t * 7.1) * Math.sin(t * 4.3));
        const ember = 0.12 * (0.65 + 0.35 * Math.sin(t * 1.1)) + (ctx.waiting ? 0.16 * Math.max(0, Math.sin(t * 3.4)) : 0);
        const [colour, heart] = STARS[Math.max(0, count - 1) % 3];
        tint.set(colour).lerp(ink.set('#FF6A6A'), shy * 0.6);
        white.set(heart);
        fire.color.set('#FF7A22').lerp(tint, clamp(light * 3)).lerp(white, clamp(light * 1.1 - 0.3)).multiplyScalar(0.62 + ember * 2.4 + 2.4 * light);
        sun.rotation.y = t * 0.35;
        sun.scale.setScalar(1 + 0.22 * light);
        near.material.color.set('#FF8A3A').lerp(tint, clamp(light * 3));
        wide.material.color.copy(tint);
        near.material.opacity = 0.3 + ember + 0.7 * light;
        near.scale.setScalar(0.16 + 0.12 * light);
        wide.scale.setScalar(0.16 + 0.5 * light);
        wide.material.opacity = 0.42 * light;
        rays.visible = floor.visible = light > 0.06;
        air.uniforms.uInk.value.copy(tint);
        air.uniforms.uK.value = 0.62 * light;
        pool.uniforms.uInk.value.copy(tint);
        // Pose: it leans into its way, turns slowly while up, and lies down with its name to the front.
        if (mode === 'up' || mode === 'follow') yaw += d * 0.32;
        else yaw += (Math.round(yaw / TAU) * TAU - yaw) * (1 - Math.exp(-d * 2.4));
        if (mode !== 'sink') { lean[0].to = clamp(go.z * 0.28, -0.4, 0.4); lean[1].to = clamp(-go.x * 0.28, -0.4, 0.4); }
        const gape = mode === 'yawn' ? bump(clamp(since / 1.4)) : 0;
        const s = swell.tick(d);
        const rest = mode === 'asleep' || mode === 'shut' ? 0.012 : 1;
        globe.position.copy(at);
        globe.position.y += waking ? Math.min(0, s * 0.03) : 0;
        globe.rotation.set(lean[0].tick(d) * rest - gape * 0.42, yaw, lean[1].tick(d) * rest);
        globe.scale.set(1 - 0.06 * gape + 0.1 * s * rest, 1 + 0.17 * gape - 0.1 * s * rest, 1 - 0.06 * gape + 0.1 * s * rest);
        // The ring stops hard on the table one way and on its catch the other, and bounces off both.
        ring.tick(d);
        hoop.rotation.x = ring.value < OPEN ? 2 * OPEN - ring.value : ring.value > 0 ? -ring.value : ring.value;
        g.updateMatrix();
        globe.updateMatrix();
        turnBack.setFromMatrix4(globe.matrix).transpose();
        pool.uniforms.uLamp.value.copy(at).setY(Math.max(0.05, at.y));
        pool.uniforms.uK.value = 0.95 * light * Math.exp(-Math.hypot(at.x, at.z) * 1.5) * clamp((at.y - HOME) * 4);
        // Steam rolls out from under it and thins.
        if (puff < 1.7) puff += d;
        for (let k = 0; k < N; k += 1) {
          const life = clamp((puff - 0.3 * hash(k * 5.1)) / (0.8 + 0.5 * hash(k * 2.3)));
          const a = hash(k * 3.7) * TAU;
          const r = 0.03 + out(life) * (0.05 + 0.08 * hash(k * 7.7));
          steam.set(k, Math.sin(a) * r, 0.036 + 0.035 * life * hash(k * 9.1), Math.cos(a) * r, 0.02 + 0.05 * life, life > 0 && life < 1 ? 0.2 * (1 - life) * Math.min(1, life * 8) : 0);
        }
        steam.done();
      },
    };
  },
};
