// The observatory's round window, by a maker who signed it: a ring of cast brass, a silvered slope engraved with the
// hours, six plaques of blue enamel each with a name, and on the ring a brass hand with an ivory knob. A touch sends the
// hand on to the next plaque, whose glass comes down over the sky and colours the light it lays on the floor.
import { THREE, std, canvasTex } from './kit.js';
import { TAU, SERIF, hash, slab, dial, star, stack, HEAVEN } from './starry.js';
import { starry as rayed } from './starcharts-parts.js';
import { DRUM, WINDOW } from './observatory-plan.js';
import { RAD, lathe } from './observatory-parts.js';

const R = DRUM.r;
// The glasses: a name, the colour it lets through, how far it turns brightness to heat.
const GLASSES = [['CLEAR', [1, 1, 1], 0], ['AMBER', [1.25, 0.78, 0.3], 0], ['ROSE', [1.3, 0.42, 0.58], 0], ['HEAT', [1, 1, 1], 1], ['VERDANT', [0.4, 1.2, 0.62], 0], ['DEEP', [0.32, 0.55, 1.5], 0]];
const PLAQUE = 23 * RAD;                              // half of what each plaque takes of the ring

// A piece of a ring facing +z, swelling to `d` at its middle, a0 to a1 clockwise from the top; its uv runs round the whole ring.
function swell(r0, r1, a0, a1, z, d, segs) {
  const rows = [[r0, 0], [r0 + 0.005, d * 0.72], [(r0 + r1) / 2, d], [r1 - 0.005, d * 0.72], [r1, 0]], position = [], uv = [], index = [], n = rows.length;
  for (let k = 0; k <= segs; k += 1) rows.forEach(([r, up], j) => {
    const a = a0 + ((a1 - a0) * k) / segs, end = k === 0 || k === segs ? 0.35 : 1;
    position.push(Math.sin(a) * r, Math.cos(a) * r, z + up * end); uv.push(a / TAU, (r - r0) / (r1 - r0));
    if (k && j) { const d1 = k * n + j, c = d1 - 1, b = d1 - n, e = b - 1; index.push(e, c, d1, e, d1, b); }
  });
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); made.setIndex(index); made.computeVertexNormals();
  return made;
}
const spread = (pen, words, x, y, wide, turned) => { pen.save(); pen.translate(x, y); if (turned) pen.rotate(Math.PI); const long = [...words], step = wide / Math.max(1, long.length); long.forEach((c, k) => pen.fillText(c, (k - (long.length - 1) / 2) * step, 0)); pen.restore(); };

// The six plaques, one under another.
function enamelled(pen, w, h) {
  pen.fillStyle = '#14286A'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) { pen.fillStyle = k % 2 ? 'rgba(4,8,40,0.2)' : 'rgba(90,130,230,0.12)'; pen.beginPath(); pen.ellipse(hash(k * 3) * w, hash(k * 5) * h, 6 + 30 * hash(k), 4 + 14 * hash(k * 7), 0, 0, TAU); pen.fill(); }
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  const tall = h / 6;
  GLASSES.forEach(([name, tint], k) => {
    pen.save(); pen.translate(w / 2, (k + 0.5) * tall); if (k > 1 && k < 5) pen.rotate(Math.PI);
    pen.strokeStyle = pen.fillStyle = '#EEC878';
    pen.lineWidth = 4; pen.strokeRect(12 - w / 2, 11 - tall / 2, w - 24, tall - 22); pen.lineWidth = 1.5; pen.strokeRect(20 - w / 2, 19 - tall / 2, w - 40, tall - 38);
    pen.font = '700 56px ' + SERIF; spread(pen, name, 0, 4, name.length * 62);
    for (const s of [-1, 1]) {
      // To either side of the name a drop of the glass itself, then a sprig of stars.
      const x = s * (name.length * 31 + 56);
      pen.beginPath(); pen.arc(x, 0, 21, 0, TAU); pen.fill();
      pen.fillStyle = name === 'HEAT' ? '#FF5A1E' : 'rgb(' + tint.map((v) => Math.round(Math.min(1, v * 0.85) * 255)).join() + ')'; pen.beginPath(); pen.arc(x, 0, 16, 0, TAU); pen.fill();
      pen.fillStyle = '#EEC878';
      for (let j = 0; ; j += 1) { const at = x + s * (52 + j * 44); if (Math.abs(at) > w / 2 - 46) break; star(pen, at, 0, j % 2 ? 7 : 14, j % 2 ? 4 : 8, 0); }
    }
    pen.restore();
  });
}
const NARROW = 0.54;                                  // its picture is this much finer up the slope than along it
function silvered(pen, w, h) {
  pen.fillStyle = '#C6C2B6'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) { pen.fillStyle = k % 2 ? 'rgba(60,54,44,0.12)' : 'rgba(255,255,255,0.2)'; pen.fillRect(hash(k * 3.1) * w, hash(k * 5.3) * h, 14 + hash(k) * 80, 1); }
  pen.fillStyle = '#14100E'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
  for (let k = 0; k <= 360; k += 1) { const x = (k / 360) * w, long = k % 30 === 0 ? 0 : k % 5 ? 15 : 27; pen.fillRect(x - (k % 5 ? 0.7 : 1.3), 5, k % 5 ? 1.4 : 2.6, long); }
  pen.fillRect(0, 3, w, 2); pen.fillRect(0, h - 5, w, 2);
  pen.font = '700 40px ' + SERIF;
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'].forEach((t, k) => { pen.save(); pen.translate((k / 12) * w, h * 0.56); pen.scale(NARROW, 1); if (k > 3 && k < 9) pen.rotate(Math.PI); pen.fillText(t, 0, 2); pen.restore(); });
  for (let k = 0; k < 12; k += 1) for (const s of [0.36, 0.5, 0.64]) { pen.save(); pen.translate(((k + s) / 12) * w, h * 0.66); pen.scale(NARROW, 1); star(pen, 0, 0, s === 0.5 ? 17 : 9, s === 0.5 ? 8 : 4, 0); pen.restore(); }
}
function signed(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#E8C680'); g.addColorStop(0.5, '#C89A4C'); g.addColorStop(1, '#9A6E2C'); pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 160; k += 1) { pen.fillStyle = k % 2 ? 'rgba(80,46,14,0.12)' : 'rgba(255,240,200,0.16)'; pen.fillRect(hash(k * 3.1) * w, hash(k * 5.3) * h, 10 + hash(k) * 90, 1); }
  pen.strokeStyle = pen.fillStyle = '#241406'; pen.lineWidth = 3; pen.strokeRect(10, 10, w - 20, h - 20); pen.lineWidth = 1; pen.strokeRect(17, 17, w - 34, h - 34);
  pen.textAlign = 'center'; pen.textBaseline = 'middle';
  pen.font = '700 40px ' + SERIF; pen.fillText('J. SMITH & GRANDDAUGHTER', w / 2, h * 0.27, w - 70);
  pen.font = 'italic 600 29px ' + SERIF; pen.fillText('opticians, by the junk yard, Totter’s Lane', w / 2, h * 0.49, w - 80);
  star(pen, w / 2, h * 0.64, 12, 8, 0); for (const s of [-1, 1]) { pen.fillRect(w / 2 + (s > 0 ? 24 : -164), h * 0.64 - 1, 140, 2); }
  pen.font = '600 29px ' + SERIF; pen.fillText('Six glasses. Move the hand for another.', w / 2, h * 0.79, w - 80);
}

export function outlook({ wall, drum, f, own, light, now, sky, plain }) {
  const { a, y, r } = WINDOW, p = wall.on([(180 - a) * RAD * R, y, 0]);
  const turn = (180 - a) * RAD, c = Math.cos(turn).toFixed(5), s = Math.sin(turn).toFixed(5);
  const glass = { value: new THREE.Vector3(1, 1, 1) }, heat = { value: 0 };
  const view = new THREE.ShaderMaterial({
    uniforms: { ...sky.uniforms, glass, heat }, vertexShader: sky.vertexShader, toneMapped: false,
    fragmentShader: 'uniform mat4 toRoom; uniform float now; uniform vec3 glass; uniform float heat; varying vec3 vInRoom;\n' + HEAVEN + '\nvec3 brought(vec3 v) { return vec3(' + c + ' * v.x + ' + s + ' * v.z, v.y, ' + c + ' * v.z - ' + s + ' * v.x); }\nvoid main() {\n  vec3 mid = vec3(' + DRUM.x.toFixed(2) + ', 0.0, ' + (-DRUM.d).toFixed(2) + ');\n  vec3 eye = (toRoom * vec4(cameraPosition, 1.0)).xyz;\n  vec3 k = heaven(mid + brought(eye - mid), brought(normalize(vInRoom - eye)), now, ' + (plain ? '1.0' : '2.0') + ') * 1.15;\n'
      + '  float warm = pow(clamp(dot(k, vec3(0.3, 0.5, 0.2)), 0.0, 1.0), 0.6);\n  k = mix(k, vec3(smoothstep(0.05, 0.5, warm), smoothstep(0.32, 0.85, warm), 0.42 * sin(min(warm, 0.5) * 6.2832) + smoothstep(0.8, 1.0, warm)), heat) * glass;\n'
      + '  gl_FragColor = vec4(k / (1.0 + max(k - 0.8, 0.0) * 0.6), 1.0);\n  #include <colorspace_fragment>\n}',
  });
  p.put(view, dial(0, r + 0.02, 48, 2), [0, 0, 0.085]);
  // The casting: a stepped rim, a channel for the plaques, a bead either side of it, a lip over the glass.
  p.put(f.brass, lathe([[r + 0.292, 0.01], [r + 0.29, 0.075], [r + 0.272, 0.112], [r + 0.258, 0.118], [r + 0.252, 0.106], [r + 0.206, 0.106], [r + 0.2, 0.128], [r + 0.188, 0.128], [r + 0.182, 0.104], [r + 0.096, 0.104], [r + 0.09, 0.128], [r + 0.078, 0.128], [r + 0.072, 0.114]], 84, { fine: true }).rotateX(Math.PI / 2));
  p.put(f.brass, lathe([[r + 0.012, 0.074], [r + 0.008, 0.094], [r - 0.004, 0.092], [r - 0.006, 0.07]], 72, { fine: true }).rotateX(Math.PI / 2));
  const slope = dial(r + 0.008, r + 0.076, 96), at = slope.attributes.position, lean = slope.attributes.normal;
  for (let i = 0; i < at.count; i += 1) { const q = Math.hypot(at.getX(i), at.getY(i)); at.setZ(i, 0.088 + (q - r) * 0.42); lean.setXYZ(i, (-at.getX(i) / q) * 0.39, (-at.getY(i) / q) * 0.39, 0.92); }
  const silver = light(std('#FFFFFF', { rough: 0.3, metal: 0.9, flat: false })); silver.map = silver.bumpMap = canvasTex(4096, 96, silvered); silver.bumpScale = 1.4;
  p.put(silver, slope);
  const enamel = light(std('#FFFFFF', { rough: 0.1, metal: 0.12, flat: false })); enamel.map = canvasTex(1024, 624, enamelled);
  for (let k = 0; k < 6; k += 1) {
    const m = (k / 6) * TAU, n = m + TAU / 12;
    const tile = swell(r + 0.099, r + 0.181, m - PLAQUE, m + PLAQUE, 0.104, 0.02, 16), uv = tile.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * TAU - m + PLAQUE) / (2 * PLAQUE), (5 - k + uv.getY(i)) / 6);
    p.put(enamel, tile);
    p.put(f.brass, lathe([[0.034, 0], [0.036, 0.008], [0.026, 0.014], [0.02, 0.013], [0.012, 0.024], [0, 0.027]], 18, { fine: true }), [Math.sin(n) * (r + 0.14), Math.cos(n) * (r + 0.14), 0.104], [Math.PI / 2, 0, 0]);
  }
  // Round the rim: stars, set thick. The maker's plate is on the wall beside it, where it can be read.
  for (let k = 0; k < 24; k += 1) { const m = ((k + 0.5) / 24) * TAU; p.put(k % 2 ? own.silver : f.worn, rayed(8, 0.022, 0.009, 0.01), [Math.sin(m) * (r + 0.229), Math.cos(m) * (r + 0.229), 0.106], [0, 0, -m]); }
  const maker = light(std('#FFFFFF', { rough: 0.3, metal: 0.7, flat: false })); maker.map = canvasTex(640, 256, signed);
  const plate = p.on([-(r + 0.59), 0.08, 0.004]);
  plate.put(f.walnut, slab(0.4, 0.172, 0.018, 0.008)); plate.put(maker, new THREE.PlaneGeometry(0.36, 0.144), [0, 0, 0.0192]);
  for (const e of [-1, 1]) for (const u of [-1, 1]) plate.put(f.brass, lathe([[0.006, 0], [0.005, 0.004], [0, 0.005]], 9, { fine: true }), [e * 0.19, u * 0.077, 0.018], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 8; k += 1) { const b = ((k + 0.5) / 8) * TAU; p.put(f.worn, lathe([[0.036, 0.05], [0.038, 0.09], [0.03, 0.1], [0.02, 0.1], [0.018, 0.112], [0, 0.116]], 16, { fine: true }), [Math.sin(b) * (r + 0.29), Math.cos(b) * (r + 0.29), 0], [Math.PI / 2, 0, 0]); }

  // The hand: a frame of brass that rides the two beads about one of the names, a point from it down to the hours, and an
  // ivory knob to take hold of. The wall is bent and the frame is not, so it is turned with the wall as it goes round.
  const hub = new THREE.Group(); hub.position.set(R * Math.sin(a * RAD), y, R * Math.cos(a * RAD)); hub.rotation.y = (a + 180) * RAD; drum.add(hub);
  const lean2 = new THREE.Group(); hub.add(lean2);
  const hand = new THREE.Group(); hand.name = 'observatory-hand'; lean2.add(hand);
  const h = stack(hand), z = 0.128, reach = PLAQUE + 0.035, knob = [Math.sin(reach) * (r + 0.14), Math.cos(reach) * (r + 0.14), z + 0.024];
  h.put(own.silver, swell(r + 0.072, r + 0.099, -reach, reach, z, 0.034, 20), [0, 0, 0], [0, 0, 0], 1, '#E6E8EC');
  h.put(own.silver, swell(r + 0.181, r + 0.202, -reach, reach, z, 0.034, 20), [0, 0, 0], [0, 0, 0], 1, '#E6E8EC');
  for (const e of [-1, 1]) h.put(own.silver, slab(0.036, 0.13, 0.04, 0.01), [Math.sin(e * reach) * (r + 0.136), Math.cos(e * reach) * (r + 0.136), z - 0.004], [0, 0, -e * reach], 1, '#E6E8EC');
  const point = new THREE.Shape(); point.moveTo(-0.046, r + 0.078); point.quadraticCurveTo(-0.014, r + 0.062, 0, r + 0.012); point.quadraticCurveTo(0.014, r + 0.062, 0.046, r + 0.078); point.closePath();
  h.put(own.silver, new THREE.ExtrudeGeometry(point, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 6 }), [0, 0, z + 0.002]);
  h.put(own.silver, rayed(8, 0.026, 0.011, 0.012), [-knob[0], knob[1], z + 0.03]);
  h.put(f.brass, lathe([[0.028, 0], [0.03, 0.008], [0.013, 0.016], [0.011, 0.03], [0.02, 0.036], [0.02, 0.042]], 20, { fine: true }), knob, [Math.PI / 2, 0, 0]);
  h.put(own.plain, lathe([[0.018, 0.042], [0.03, 0.053], [0.034, 0.069], [0.028, 0.085], [0.013, 0.093], [0, 0.094]], 22, { fine: true }), knob, [Math.PI / 2, 0, 0], 1, '#EDE0C0');
  h.done();
  let [at0, from, to, tried] = [0, 0, 0, null];
  const lamp = light.lamps[3], base = lamp.clone(), tint = [0, 0, 0];
  const show = () => {
    const k = Math.floor(at0), u = at0 - k, [, p0, h0] = GLASSES[k % 6], [, p1, h1] = GLASSES[(k + 1) % 6];
    p0.forEach((v, i) => { tint[i] = v + (p1[i] - v) * u; });
    glass.value.set(...tint); heat.value = h0 + (h1 - h0) * u;
    hand.rotation.z = (-at0 / 6) * TAU;
    const x0 = Math.sin((at0 / 6) * TAU) * (r + 0.14), q = -x0 / R;
    lean2.rotation.y = q; lean2.position.set(-x0 * Math.cos(q) - R * Math.sin(q), 0, R + x0 * Math.sin(q) - R * Math.cos(q));
    lamp.copy(base); lamp.r *= tint[0] * (1 + 0.9 * heat.value); lamp.g *= tint[1] * (1 - 0.3 * heat.value); lamp.b *= tint[2] * (1 - 0.8 * heat.value);
  };
  return {
    view,
    // Each touch sends the hand on by one: p from 0 to 1 as it goes, with a catch in it as it drops home.
    touch(p, state) {
      if (tried !== state.count) { tried = state.count; from = to; to = from + 1; }
      const q = Math.min(1, p / 0.86);
      at0 = from + (to - from) * (q * q * (3 - 2 * q)) + 0.03 * Math.sin(Math.max(0, p - 0.86) / 0.14 * Math.PI) * (p < 1 ? 1 : 0);
      if (p >= 1) at0 = to;
      show();
    },
    // Laid on again after the lamps have come up.
    settle: show,
  };
}
