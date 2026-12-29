// A sonic blaster of the fifty-first century, chunky and square at the mouth, lying on its side: brushed
// silver, a lit panel, a dark red grip worn by somebody else's hand. Clicked, it whirs up and takes a
// neat square out of what it lay on, with stars at the bottom, and puts it back; clicked again it goes
// pop and is a banana; and the banana, pointed with great conviction, goes pop and is a blaster.
import { THREE, mat, metals, ownSkin, skins, cut, roundRect, lathe, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, tiled, sheet, hash, mix, ease, bump, clamp, out, back, bounce, crew, weld, block, bar, TAU, lit } from './craft.js';

const SIDE = 0.1;                                   // the square it cuts
const HOLE = new THREE.Vector3(0.04, 0, 0.012);    // and its middle
const BLUE = '#58B4FF';

// The hole: a square shaft looked into, its walls ruled with light, stars at the bottom. It opens cell by cell.
function shaft(parent) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uOpen: { value: 0 }, uT: { value: 0 }, uGuest: { value: 0 }, uEye: { value: new THREE.Vector3(0, 0.3, 0.3) } },
    vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'varying vec3 at; uniform float uOpen; uniform float uT; uniform float uGuest; uniform vec3 uEye;',
      'float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'float rule(float v, float w) { float d = abs(fract(v + 0.5) - 0.5); return smoothstep(w, w * 0.25, d); }',
      'void main() {',
      '  float half_ = ' + (SIDE / 2).toFixed(4) + '; float deep = 0.095;',
      '  vec2 cell = floor((at.xz / (half_ * 2.0) + 0.5) * 5.0);',
      '  float turn = rnd(cell + 3.0);',
      '  if (uOpen <= 0.0 || turn * 0.92 > uOpen) discard;',
      '  vec3 ray = normalize(at - uEye);',
      '  vec3 far = vec3((sign(ray.x) * half_ - at.x) / ray.x, -deep / ray.y, (sign(ray.z) * half_ - at.z) / ray.z);',
      '  float t = min(far.y, min(far.x, far.z));',
      '  vec3 p = at + ray * t; float down = -p.y / deep;',
      '  vec3 ink = vec3(0.004, 0.007, 0.02);',
      '  if (t == far.y) {',
      '    for (int k = 0; k < 3; k++) { vec2 q = p.xz * (150.0 + 110.0 * float(k)) + float(k) * 7.3; vec2 c = floor(q); float s = rnd(c);',
      '      float d = length(fract(q) - 0.5 - 0.3 * (vec2(rnd(c + 1.0), rnd(c + 2.0)) - 0.5));',
      '      ink += step(0.74, s) * smoothstep(0.2, 0.0, d) * (0.75 + 0.35 * sin(uT * 3.0 + s * 90.0)) * mix(vec3(1.0, 0.86, 0.66), vec3(0.7, 0.86, 1.0), rnd(c + 5.0)) * 1.5; }',
      '    ink += vec3(0.16, 0.07, 0.3) * exp(-dot(p.xz - 0.012, p.xz - 0.012) * 1500.0) + vec3(0.02, 0.1, 0.2) * exp(-dot(p.xz + 0.02, p.xz + 0.02) * 1400.0);',
      '    if (uGuest > 0.0) { float a = 0.4 * sin(uT * 1.3); vec2 q = p.xz - vec2(mix(-0.06, 0.06, uGuest), 0.012 * sin(uGuest * 5.0)); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;',
      '      if (abs(q.x) < 0.0052 && abs(q.y) < 0.0095) { ink = vec3(0.03, 0.13, 0.42) * (abs(q.x) < 0.0005 ? 0.4 : 1.0); if (abs(abs(q.x) - 0.0025) < 0.0014 && abs(q.y + 0.0055) < 0.0016) ink = vec3(1.0, 0.86, 0.5); }',
      '      ink += vec3(0.8, 0.9, 1.0) * exp(-dot(q + vec2(0.0, 0.0108), q + vec2(0.0, 0.0108)) * 400000.0) * (0.5 + 0.5 * sin(uT * 6.0)); }',
      '  } else {',
      '    float along = (t == far.x ? p.z : p.x) / (half_ * 2.0) + 0.5;',
      '    float lines = max(rule(along * 5.0, 0.035), rule(down * 5.0, 0.04));',
      '    ink += vec3(0.1, 0.42, 1.0) * lines * mix(1.0, 0.12, down) + vec3(0.01, 0.05, 0.14) * (1.0 - down);',
      '    if (down < 0.085) ink = mix(vec3(0.42, 0.23, 0.1), vec3(0.2, 0.1, 0.04), rnd(vec2(floor(down * 150.0), floor(along * 3.0))));',
      '  }',
      '  vec2 rim = half_ - abs(at.xz);',
      '  ink += vec3(0.25, 0.65, 1.0) * smoothstep(0.0016, 0.0, min(rim.x, rim.y)) * 1.3;',
      '  ink += vec3(0.4, 0.8, 1.0) * smoothstep(0.1, 0.0, uOpen - turn * 0.92) * step(uOpen, 0.999);',
      '  gl_FragColor = vec4(ink, 1.0);',
      '  #include <colorspace_fragment>',
      '}',
    ].join('\n'),
    toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const mesh = put(parent, new THREE.PlaneGeometry(SIDE, SIDE).rotateX(-Math.PI / 2), m, [HOLE.x, 0.0016, HOLE.z]);
  mesh.raycast = () => {};
  mesh.visible = false;
  return mesh;
}

// What its panel says.
const says = (big, small, bars) => canvasTex(256, 128, (pen, w, h) => {
  pen.fillStyle = '#04121C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(88,180,255,0.16)';
  for (let k = 0; k < 16; k += 1) { pen.beginPath(); pen.moveTo(k * 16, 0); pen.lineTo(k * 16, h); pen.moveTo(0, k * 16); pen.lineTo(w, k * 16); pen.stroke(); }
  pen.fillStyle = '#7CB8E0';
  pen.textAlign = 'left';
  pen.font = '700 38px "Courier New", monospace';
  pen.fillText(big, 14, 48);
  pen.fillStyle = '#5C93C8';
  pen.font = '700 25px "Courier New", monospace';
  pen.fillText(small, 14, 80);
  for (let k = 0; k < 10; k += 1) { pen.fillStyle = k < bars ? (k > 7 ? '#B4DCFF' : '#58B4FF') : 'rgba(88,180,255,0.2)'; pen.fillRect(14 + k * 23, 94, 17, 17); }
});

// A flat shape in the gun's own side view, given a thickness about its middle.
const slab = (s, thick, bevel) => cut(s, thick, bevel, 4).translate(0, 0, -thick / 2);
const poly = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

export default {
  id: 'squaregun',
  line: 'Sonic blaster. Square holes, neatly',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const under = shade(g, 0.095, 0.06, 0.7, [0, 0.004]);
    const hole = shaft(g);
    // What is held: the blaster or the banana, both drawn from the side with the mouth toward +x.
    const hold = group(g);
    const gun = group(hold, [-0.016, 0.021, 0]);
    const trim = mat('#7A8086', { rough: 0.3, metal: 0.9, shine: 0.8 });
    const old = metals.pewter();
    const brushed = tiled(canvasTex(256, 256, (pen, w, h) => {
      pen.fillStyle = '#EEEEEC';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 520; k += 1) { pen.fillStyle = (hash(k) > 0.5 ? 'rgba(255,255,255,' : 'rgba(70,72,76,') + (0.02 + 0.06 * hash(k * 3)) + ')'; pen.fillRect(hash(k * 5) * w - 60, hash(k * 7) * h, 60 + 200 * hash(k * 9), 0.6 + hash(k * 11)); }
    }));
    brushed.repeat.set(11, 11);
    const steel = mat('#8A9199', { rough: 0.36, metal: 0.85, map: brushed, shine: 0.85 });
    const dark = mat('#4E5358', { rough: 0.42, metal: 0.8, shine: 0.9 });
    const soot = mat('#0C1016', { rough: 0.95, shine: 0.3 });
    const hide = ownSkin(skins.hide, { rough: 0.62, strength: 2.2, tile: 0.13 }, '#560A09');
    hide.map = null;
    hide.envMapIntensity = 0.4;
    const thread = mat('#4A100E', { rough: 0.8 });
    const c = crew(gun);
    // The receiver, a step narrower above and below, and the spine along its top.
    c.put(steel, slab(poly([[-0.062, -0.012], [-0.054, -0.019], [0.04, -0.019], [0.048, -0.012], [0.048, 0.013], [0.041, 0.02], [-0.046, 0.02], [-0.062, 0.008]]), 0.03, 0.0026));
    c.put(dark, slab(poly([[-0.05, 0.018], [0.05, 0.018], [0.05, 0.023], [0.044, 0.026], [-0.036, 0.026]]), 0.017, 0.0012));
    c.put(trim, slab(poly([[-0.03, 0.025], [0.036, 0.025], [0.033, 0.0285], [-0.025, 0.0285]]), 0.009, 0.0009));
    // The square barrel: three collars growing to the mouth.
    const frame = (size, wall, long, soft) => cut(roundRect(size, size, soft), long, 0.001, 3).rotateY(Math.PI / 2);
    c.put(dark, frame(0.026, 0, 0.046, 0.003), [0.046, 0, 0]);
    for (const [x, s] of [[0.049, 0.031], [0.0585, 0.031], [0.068, 0.031]]) c.put(steel, frame(s, 0, 0.0062, 0.004), [x, 0, 0]);
    const mouth = roundRect(0.041, 0.041, 0.0045);
    const gap = new THREE.Path(roundRect(0.0295, 0.0295, 0.002).getPoints(5).reverse());
    mouth.holes.push(gap);
    c.put(steel, cut(mouth, 0.019, 0.0016, 4).rotateY(Math.PI / 2), [0.0785, 0, 0]);
    const lip = roundRect(0.0375, 0.0375, 0.003);
    lip.holes.push(new THREE.Path(roundRect(0.0285, 0.0285, 0.0018).getPoints(5).reverse()));
    c.put(trim, cut(lip, 0.0024, 0.0007, 3).rotateY(Math.PI / 2), [0.0968, 0, 0]);
    // The grip: a dark red leather swell on a pewter strap, stitched round its edge, a cap at the foot.
    const gripShape = (k) => { const s = new THREE.Shape(); const p = ([x, y]) => [-0.0405 + (x + 0.0405) * k, -0.044 + (y + 0.044) * k]; s.moveTo(...p([-0.052, -0.017])); s.bezierCurveTo(...p([-0.05, -0.034]), ...p([-0.06, -0.05]), ...p([-0.063, -0.071])); s.lineTo(...p([-0.034, -0.073])); s.bezierCurveTo(...p([-0.034, -0.056]), ...p([-0.023, -0.044]), ...p([-0.02, -0.017])); s.closePath(); return s; };
    c.put(old, slab(gripShape(1), 0.019, 0.0016));
    c.put(hide, slab(gripShape(0.86), 0.028, 0.0045));
    for (const s of [-1, 1]) {
      const edge = gripShape(0.74).getSpacedPoints(30);
      edge.slice(0, 30).forEach((p, k) => { const q = edge[k + 1]; c.put(thread, new THREE.CylinderGeometry(0.00034, 0.00034, 0.0024, 5, 1, true), [(p.x + q.x) / 2, (p.y + q.y) / 2, s * 0.0141], [0, 0, Math.atan2(q.y - p.y, q.x - p.x) - Math.PI / 2]); });
      c.put(trim, lathe([[0.0052, 0], [0.0048, 0.0009], [0.0034, 0.0016, 1], [0.003, 0.0012], [0, 0.0012]], 28, 1).rotateX(s * Math.PI / 2), [-0.0405, -0.041, s * 0.0138]);
    }
    c.put(trim, slab(poly([[-0.0655, -0.07], [-0.0325, -0.0725], [-0.032, -0.0775], [-0.066, -0.075]]), 0.0275, 0.0014));
    // The guard, and the trigger in it.
    c.put(trim, bar([[-0.02, -0.018, 0], [-0.019, -0.033, 0], [-0.009, -0.0395, 0], [0.006, -0.037, 0], [0.013, -0.027, 0], [0.014, -0.018, 0]], 0.0017, 22, 9));
    const trigger = put(gun, bar([[0, 0.002, 0], [0.0022, -0.006, 0], [0.0005, -0.0115, 0], [0.0032, -0.0155, 0]], (v) => 0.0023 - 0.0009 * v, 14, 10), trim, [-0.0035, -0.018, 0]);
    // The cell at its back.
    c.put(trim, lathe([[0.0105, 0], [0.0098, 0.001], [0.0098, 0.006], [0.009, 0.0075, 1], [0.0068, 0.0085], [0.0068, 0.0105, 1], [0.005, 0.0125], [0, 0.013]], 32, 1).rotateZ(Math.PI / 2), [-0.0605, -0.002, 0]);
    // A bright square let into each side of the mouth, its maker's whole argument.
    const mark = roundRect(0.0125, 0.0125, 0.0008);
    mark.holes.push(new THREE.Path(roundRect(0.0095, 0.0095, 0.0004).getPoints(2).reverse()));
    for (const s of [-1, 1]) c.put(trim, slab(mark, 0.001, 0.0002), [0.088, 0, s * 0.0222]);
    // Its cheeks: a bright bezel for the panel, screws, a cooling slot or five.
    for (const s of [-1, 1]) {
      const bezel = roundRect(0.05, 0.0262, 0.003);
      bezel.holes.push(new THREE.Path(roundRect(0.0442, 0.0212, 0.0016).getPoints(4).reverse()));
      c.put(trim, slab(bezel, 0.0024, 0.0007), [-0.017, 0.0005, s * 0.0153]);
      for (const [x, y] of [[-0.053, -0.0115], [-0.0475, 0.0125], [0.0415, 0.0135], [0.0415, -0.0125]]) {
        c.put(old, lathe([[0.0023, 0], [0.0018, 0.0009], [0, 0.0011]], 14, 1).rotateX(s * Math.PI / 2), [x, y, s * 0.0149]);
        c.put(dark, new THREE.BoxGeometry(0.0034, 0.0005, 0.0004), [x, y, s * 0.01595], [0, 0, hash(x * 90 + y * 700) * 3]);
      }
      for (let k = 0; k < 5; k += 1) c.put(soot, new THREE.BoxGeometry(0.0014, 0.017, 0.0009), [0.0165 + k * 0.0042, 0, s * 0.0151], [0, 0, -0.22]);
    }
    c.done();
    const words = [says('SQUARE 1:1', 'SONIC 51C  RDY', 9), says('FLOOR: OK', 'PUT BACK NICELY', 7), says('POTASSIUM', 'TRACES FOUND', 10)];
    const screen = lit('#FFFFFF', 0.45, { map: words[0] });
    for (const s of [-1, 1]) put(gun, new THREE.PlaneGeometry(0.0446, 0.0216), screen, [-0.017, 0.0005, s * 0.0155], [0, s < 0 ? Math.PI : 0, 0]);
    // The squares of light: along the spine and round the barrel to the mouth.
    const lights = Array.from({ length: 8 }, (_, k) => {
      const m = lit(BLUE);
      const x = -0.026 + k * 0.0125;
      const parts = k < 5 ? [new THREE.BoxGeometry(0.0062, 0.0016, 0.0062).translate(x, 0.0288, 0), ...[-1, 1].map((s) => new THREE.BoxGeometry(0.0044, 0.0036, 0.0009).translate(x - 0.008, 0.0171, s * 0.0152))] : [-1, 1].map((s) => new THREE.BoxGeometry(0.0036, 0.016, 0.0024).translate(0.0471 + (k - 4) * 0.0096 - 0.0002, 0, s * 0.0133));
      put(gun, weld(parts), m);
      return m;
    });
    const lens = canvasTex(128, 128, (pen, w) => {
      pen.fillStyle = '#0A2038';
      pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 6; k += 1) { pen.strokeStyle = 'rgba(150,215,255,' + (0.25 + k * 0.14) + ')'; pen.lineWidth = 4; const e = 6 + k * 10; pen.strokeRect(e, e, w - e * 2, w - e * 2); }
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(57, 57, 14, 14);
    });
    const eye = lit('#FFFFFF', 0.8, { map: lens });
    put(gun, new THREE.PlaneGeometry(0.0305, 0.0305).rotateY(Math.PI / 2), eye, [0.0885, 0, 0]);
    const glow = halo(gun, BLUE, 0.11, [0.102, 0, 0], 0);

    // The banana: five soft sides, freckled, held as one would hold a blaster.
    const peel = canvasTex(512, 256, (pen, w, h) => {
      const along = pen.createLinearGradient(0, 0, 0, h);
      for (const [t, ink] of [[0, '#4A3416'], [0.025, '#6B5320'], [0.05, '#A9A53A'], [0.16, '#D9C23A'], [0.3, '#F6CC34'], [0.8, '#F4C730'], [0.94, '#D3BC3C'], [0.972, '#6E5422'], [1, '#2E1F10']]) along.addColorStop(t, ink);
      pen.fillStyle = along;
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 5; k += 1) { const x = ((k + 0.5) / 5) * w; const band = pen.createLinearGradient(x - 16, 0, x + 16, 0); band.addColorStop(0, 'rgba(120,96,20,0)'); band.addColorStop(0.5, 'rgba(110,80,16,0.6)'); band.addColorStop(1, 'rgba(120,96,20,0)'); pen.fillStyle = band; pen.fillRect(x - 16, 0, 32, h); }
      for (let k = 0; k < 300; k += 1) { pen.fillStyle = 'rgba(84,46,14,' + (0.3 + 0.5 * hash(k)) + ')'; pen.beginPath(); pen.ellipse(hash(k * 3.3) * w, (0.17 + 0.75 * hash(k * 5.1)) * h, 1.6 + 5 * hash(k * 7) ** 3, 0.9 + 2.4 * hash(k * 7) ** 3, 0, 0, TAU); pen.fill(); }
    });
    const banana = group(hold, [0, 0.004, 0]);
    const wide = (v) => (v < 0.13 ? mix(0.0049, 0.0042, clamp(v / 0.06)) + 0.0075 * ease(clamp((v - 0.06) / 0.09)) : v > 0.965 ? mix(0.0043, 0.0032, (v - 0.965) / 0.035) : 0.0043 + 0.0132 * Math.sin(Math.PI * clamp(mix(0.215, 1, (v - 0.13) / 0.835))) ** 0.55);
    const middle = (v) => { const a = mix(2.62, 0.62, v); return [Math.cos(a) * 0.092, Math.sin(a) * 0.092 - 0.074, a]; };
    const skinGeo = sheet(30, 36, (u, v) => {
      const [x, y, a] = middle(v);
      const s = u * TAU;
      const r = wide(v) * (1 + 0.07 * Math.cos(s * 5 + Math.PI));
      return [x + Math.cos(a) * Math.cos(s) * r, y + Math.sin(a) * Math.cos(s) * r, Math.sin(s) * r];
    }, (u, v) => [u, 1 - v], true);
    const yellow = mat('#F2C76A', { rough: 0.56, map: peel, shine: 0.85, side: THREE.DoubleSide });
    put(banana, skinGeo, yellow);
    for (const [v, r, ink] of [[0, 0.0049, '#7A6230'], [1, 0.0032, '#22170C']]) { const [x, y, a] = middle(v); put(banana, new THREE.SphereGeometry(r * 1.02, 18, 6), mat(ink, { rough: 0.85 }), [x, y, 0], [0, 0, a], [1, 0.32, 1]); }
    banana.visible = false;

    // Where it lies, where it aims from, and where it is when the pop comes.
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.13, 0, 0));
    const aimAt = new THREE.Vector3(-0.085, 0.112, -0.05);
    const [ax, ay, az] = [new THREE.Vector3().subVectors(HOLE, aimAt).normalize(), new THREE.Vector3(), new THREE.Vector3()];
    az.crossVectors(ax, new THREE.Vector3(0, 1, 0)).normalize();
    ay.crossVectors(az, ax);
    const aim = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, ay, az));
    const up = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.28, -0.25, 0.06));
    const rest = new THREE.Vector3(0, 0.0258, -0.004);
    const high = new THREE.Vector3(0, 0.1, 0.0);
    const pose = { at: aimAt, q: aim, k: 0, low: rest.y };
    const seat = new THREE.Vector3();
    // The light it throws: four edges and a square on the floor.
    const beam = group(g);
    const from = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => new THREE.Vector3(0.0835, y * 0.0145 + 0.021, z * 0.0145).applyQuaternion(aim).add(aimAt));
    const to = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => new THREE.Vector3(HOLE.x + (y * SIDE) / 2, 0.0024, HOLE.z + (z * SIDE) / 2));
    const thin = lit(BLUE, 1.3, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const film = lit(BLUE, 1, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const veil = new THREE.BufferGeometry();
    const lines = crew(beam);
    const corners = [];
    for (let k = 0; k < 4; k += 1) {
      const n = (k + 1) % 4;
      lines.put(thin, bar([from[k].toArray(), to[k].toArray()], 0.0005, 2, 6));
      lines.put(thin, bar([to[k].toArray(), to[n].toArray()], 0.0008, 2, 6));
      for (const p of [from[k], to[k], to[n], from[k], to[n], from[n]]) corners.push(...p.toArray());
    }
    lines.done();
    veil.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
    put(beam, veil, film).raycast = () => {};
    beam.visible = false;
    // Twenty-five squares: the floor on its way in and out, or the bits a pop throws.
    const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0155, 0.0012, 0.0155), lit(BLUE, 1.15, { transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), 25);
    bits.raycast = () => {};
    bits.frustumCulled = false;
    bits.visible = false;
    g.add(bits);
    const holder = new THREE.Object3D();
    const muzzle = from.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(0.25);
    const flash = halo(g, '#CFEAFF', 0.26, [0, 0.13, 0], 0);
    flash.material.depthTest = false;
    const steam = motes(g, 44, '#FFE07A', { additive: false });
    const state = { count: 0, whir: 0, run: 0, open: 0, beam: 0, burst: -1, steam: -1, shake: 0, guest: 0 };
    const settle = spring(0, 17, 0.2);
    const pull = spring(0, 24, 0.5);
    const whirr = (at, len, level = 0.05, f = 190, top = 1500) => { sounds.tone(f, { at, to: top, len, level, wave: 'sawtooth', attack: 0.15, vib: [23, 16], band: 1700, q: 3 }); sounds.tone(f * 2.02, { at, to: top * 2, len, level: level * 0.4, attack: 0.2, vib: [31, 24] }); for (let k = 0; k < 9; k += 1) sounds.tone(700 + k * 130, { at: at + len * (1 - (1 - k / 9) ** 1.7), len: 0.05, level: level * 0.45, wave: 'square', band: 3000 }); };
    const lift = (at, q, wait = 0, len = 0.7) => { play.at(wait, () => { pose.at = at; pose.q = q; }); play.go(len, (p) => { pose.k = mix(0, 1, back(ease(p))); }, wait); sounds.air(700, { at: wait, to: 1500, len: 0.3, level: 0.025 }); };
    const drop = (wait, len, what) => { play.go(len, (p) => { pose.k = 1 - bounce(p); if (p === 1) settle.push(1.2); }, wait); const land = wait + len / 2.75; if (what === 'gun') { sounds.struck(330, { at: land, of: 'tin', level: 0.09, len: 0.8 }); sounds.thud(land, 0.1, 130); sounds.struck(360, { at: land + len * 0.36, of: 'tin', level: 0.035, len: 0.5 }); } else { sounds.thud(land, 0.11, 150); sounds.thud(land + len * 0.36, 0.05, 170); } };
    const pop = (wait, fruit) => {
      play.at(wait, () => { gun.visible = !fruit; banana.visible = fruit; state.burst = 0; state.whir = 0; flash.position.copy(hold.position); flash.position.y += 0.018; });
      play.go(0.75, (p) => { state.burst = p < 1 ? p : -1; }, wait);
      play.go(0.42, (p) => { hold.scale.setScalar(mix(0.35, 1, back(p))); }, wait);
      sounds.tone(260, { at: wait, to: 1250, len: 0.075, level: 0.17 });
      sounds.air(1500, { at: wait, to: 500, len: 0.1, level: 0.1 });
      sounds.struck(1560, { at: wait + 0.05, of: 'glass', level: 0.03, len: 0.7 });
    };
    return {
      group: g,
      line: () => ['Sonic blaster. Square holes, neatly', 'It has one other setting', 'Good source of potassium. Point it'][state.count % 3],
      click() {
        if (play.busy) return;
        const n = state.count % 3;
        const again = state.count > 2;
        if (n === 0) {
          lift(aimAt, aim);
          play.go(1.5, (p) => { state.whir = ease(p); }, 0.3);
          whirr(0.3, 1.35);
          play.go(0.35, (p) => { state.beam = out(p); }, 1.35);
          play.at(1.75, () => { pull.push(9); });
          play.go(0.7, (p) => { state.open = p; }, 1.8);
          sounds.tone(1900, { at: 1.8, to: 240, len: 0.6, level: 0.07, wave: 'square', band: 1800, q: 4 });
          sounds.air(2600, { at: 1.8, to: 300, len: 0.7, level: 0.06 });
          sounds.tone(74, { at: 2.4, len: 2.0, level: 0.05, attack: 0.5, vib: [0.8, 3] });
          play.go(0.3, (p) => { state.beam = 1 - p; }, 2.6);
          if (again) play.go(2.6, (p) => { state.guest = p < 1 ? Math.max(0.001, p) : 0; }, 2.3);
          // Put back as found, everything the other way about.
          play.go(0.3, (p) => { state.beam = out(p); }, 4.6);
          play.at(4.9, () => { pull.push(9); });
          play.go(0.7, (p) => { state.open = 1 - p; }, 4.95);
          sounds.tone(240, { at: 4.95, to: 1900, len: 0.6, level: 0.07, wave: 'square', band: 1800, q: 4 });
          sounds.air(300, { at: 4.95, to: 2600, len: 0.7, level: 0.06 });
          sounds.struck(180, { at: 5.63, of: 'wood', level: 0.13 });
          play.go(0.9, (p) => { state.beam = 1 - clamp(p * 3); state.whir = 1 - ease(p); }, 5.7);
          drop(6.1, 0.85, 'gun');
          play.at(6.3, () => { screen.map = words[1]; state.count += 1; });
        } else if (n === 1) {
          lift(high, up, 0, 0.6);
          play.go(1.5, (p) => { state.whir = p; state.shake = p ** 3; if (p === 1) state.shake = 0; }, 0.25);
          whirr(0.25, 1.5, 0.055, 190, 2100);
          pop(1.75, true);
          drop(2.55, 0.8, 'fruit');
          play.at(2.8, () => { state.count += 1; });
        } else {
          lift(high, up, 0, 0.6);
          // It does its best.
          play.go(0.8, (p) => { state.shake = 0.3 * bump(p); }, 0.75);
          sounds.tone(150, { at: 0.75, to: 330, len: 0.45, level: 0.05, wave: 'triangle', vib: [13, 14] });
          sounds.tone(330, { at: 1.2, to: 95, len: 0.45, level: 0.045, wave: 'triangle', vib: [9, 12] });
          play.go(1.0, (p) => { state.shake = 0.85 * p * p; if (p === 1) state.shake = 0; }, 1.75);
          sounds.tone(150, { at: 1.75, to: 620, len: 1.0, level: 0.055, wave: 'triangle', vib: [17, 24] });
          pop(2.75, false);
          play.at(2.76, () => { screen.map = words[2]; });
          play.go(3.4, (p) => { state.steam = p < 1 ? p : -1; }, 2.85);
          sounds.air(3800, { at: 2.95, to: 1500, len: 1.1, level: 0.022, attack: 0.2 });
          drop(3.55, 0.85, 'gun');
          play.at(3.8, () => { state.count += 1; });
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const k = pose.k;
        const s = state.shake;
        seat.copy(rest);
        if (banana.visible) seat.y = 0.0188;
        hold.position.lerpVectors(seat, pose.at, k);
        hold.position.y += Math.sin(t * 2.1) * 0.0022 * clamp(k);
        hold.position.x += Math.sin(t * 71) * 0.0022 * s;
        hold.quaternion.copy(flat).slerp(pose.q, clamp(k, 0, 1.08));
        hold.rotateX(settle.tick(dt) * 0.05 * (1 - clamp(k)) + Math.sin(t * 57) * 0.07 * s);
        hold.rotateZ(Math.sin(t * 83) * 0.05 * s + pull.tick(dt) * 0.12);
        trigger.rotation.z = -0.3 * clamp(state.beam) - 0.2 * s;
        under.material.opacity = mix(0.7, 0.16, clamp(k));
        // Blue squares run down it, faster as it winds up; at rest one goes by now and then.
        const buzz = clamp(ctx.buzz ?? 0);
        const whir = Math.max(state.whir, buzz * 0.7);
        state.run = (state.run + Math.min(dt, 0.1) * mix(0.32, 3.1, whir)) % 1;
        const head = state.run * mix(26, 9, clamp(whir * 3)) - 1;
        lights.forEach((m, i) => { const d = head - i; const on = d >= 0 ? Math.exp(-d * 0.75) : Math.exp(d * 4); m.color.set(BLUE).multiplyScalar(0.36 + whir * 0.3 + 1.5 * on); });
        eye.color.setScalar(0.55 + 1.5 * whir);
        glow.material.opacity = 0.75 * whir * (0.9 + 0.1 * Math.sin(t * 40));
        screen.color.setScalar(0.45 + 0.05 * Math.sin(t * 3) + (ctx.waiting ? 0.35 * (Math.sin(t * 5) > 0) : 0));
        beam.visible = state.beam > 0.01;
        thin.opacity = state.beam * (0.86 + 0.14 * Math.sin(t * 47));
        film.opacity = state.beam * 0.09;
        // The hole, looked into from where the owner stands.
        hole.visible = state.open > 0;
        const u = hole.material.uniforms;
        u.uOpen.value = state.open;
        u.uT.value = t % 600;
        u.uGuest.value = state.guest;
        if (ctx.eye) u.uEye.value.copy(ctx.eye).sub(hole.position);
        const moving = state.open > 0 && state.open < 1;
        bits.visible = moving || state.burst >= 0;
        if (bits.visible) {
          for (let i = 0; i < 25; i += 1) {
            const [cx, cz] = [((i % 5) - 2) * 0.02, (Math.floor(i / 5) - 2) * 0.02];
            if (moving) {
              const p = clamp((state.open - hash(i * 3.7) * 0.6) / 0.4);
              const e = p * p;
              holder.position.set(mix(HOLE.x + cx, muzzle.x, e), mix(0.004, muzzle.y, e) + 0.02 * bump(p), mix(HOLE.z + cz, muzzle.z, e));
              holder.rotation.set(p * 2, p * 3, p);
              holder.scale.setScalar(p <= 0 || p >= 1 ? 0.0001 : mix(1, 0.12, e));
            } else {
              const a = i * 2.4;
              const q = out(state.burst);
              const h = 1 - (i + 0.5) * 0.08;
              const r = q * (0.075 + 0.07 * hash(i * 9));
              const flatR = Math.sqrt(1 - h * h);
              holder.position.set(hold.position.x * 0.3 + flash.position.x * 0.7 + Math.cos(a) * flatR * r * 1.25, flash.position.y + h * r * 0.8, flash.position.z + Math.sin(a) * flatR * r);
              holder.rotation.set(a + q * 2, a * 2, q * 3);
              holder.scale.setScalar(Math.max(0.0001, (1 - state.burst) * (0.4 + 0.5 * hash(i * 5))));
            }
            holder.updateMatrix();
            bits.setMatrixAt(i, holder.matrix);
          }
          bits.instanceMatrix.needsUpdate = true;
        }
        flash.material.opacity = state.burst >= 0 ? 0.6 * (1 - clamp(state.burst * 2.6)) : 0;
        // A wisp off the mouth that smells of banana.
        steam.points.visible = state.steam >= 0;
        if (state.steam >= 0) {
          for (let i = 0; i < steam.n; i += 1) {
            const p = clamp((state.steam - (i / steam.n) * 0.5) / 0.5);
            const curl = p * 7 + (i % 2) * 2.4 + t * 0.7;
            steam.set(i, hold.position.x + 0.082 + Math.sin(curl) * (0.003 + 0.016 * p), hold.position.y + 0.004 + p * 0.115, hold.position.z - 0.018 + Math.cos(curl) * (0.003 + 0.012 * p), 0.007 + 0.02 * p, p > 0 ? 0.3 * bump(p) : 0);
          }
          steam.done();
        }
      },
    };
  },
};
