// The cradle of a key that puts time in order: a dark bronze stand with six jointed arms round an empty
// middle, and at the foot of each an enamel plaque of the thing its crystal hides in (segments.js), a
// small sonic engraved round it. Crystals let go elsewhere in the ship fly in here and float in their
// places. Clicked with some missing, the arms feel about for them and those plaques gleam. With all six:
// first click, the cube closes, and everything stops; second, it goes half white and half black, and two
// voices ask for it, most politely; third, it gives itself to neither and its pieces go off to hide again,
// and the rim has one more star.
import { THREE, worn, metals, mat, lit, lathe, cut, put, group, shade, halo, motes, clockwork, sounds, canvasTex, keep, disc, ease, bump, back, out, clamp, mix, hash, join, LOW, TAU } from './craft.js';
import { SEGMENTS, segmentShape, crystal, freedNow, unfree } from './segments.js';

const S = 0.06;                                     // the cube's side
const UP = 0.124;                                   // its middle over the floor
const APART = 0.0085;                               // how far the segments float from one another
const NOTES = [0, 4, 7, 11, 14, 19];                // each segment's own, over 392
const WORDS = ['None', 'One', 'Two', 'Three', 'Four', 'Five'];
const TILT = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0));
const BACK = TILT.clone().invert();
const DIRS = Array.from({ length: SEGMENTS }, (_, k) => { const v = new THREE.Vector3(); v.setComponent(k >> 1, k % 2 ? 1 : -1); return v; });
// Standing on its corner the cube turns one face to each arm.
const HOMES = DIRS.map((d) => d.clone().applyQuaternion(TILT));
const AZ = HOMES.map((h) => Math.atan2(h.x, h.z));

// The segments' own crystal, deeper in the blue here where six of them lie one behind another.
const ice = () => { const m = crystal(); m.color.set('#4E9CE0'); m.emissive.set('#1450A8'); m.envMapIntensity = 0.62; m.roughness = 0.1; return m; };

// Edges as fine rods, in the cube's own measure.
const edges = (pairs) => join(pairs.map(([a, b]) => {
  const along = b.clone().sub(a);
  return new THREE.CylinderGeometry(0.0055, 0.0055, along.length(), 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2).toNonIndexed();
}));

// Where a crystal is wanted: the ghost of one, its faces faint, brighter where they turn away, and a
// slow glint going over them.
const ghostly = (k) => new THREE.ShaderMaterial({
  name: 'tardis-find-ghost',
  uniforms: { uT: { value: 0 }, uK: { value: k * 1.7 }, uBright: { value: 0 }, uColor: { value: new THREE.Color('#5FB0FF') } },
  vertexShader: `varying vec3 vN; varying vec3 vE; varying vec3 vP;
void main() { vP = position; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vE = -p.xyz; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float uT; uniform float uK; uniform float uBright; uniform vec3 uColor; varying vec3 vN; varying vec3 vE; varying vec3 vP;
void main() {
  vec3 n = normalize(vN);
  float turn = 1.0 - abs(dot(n, normalize(vE)));
  float face = 0.5 + 0.5 * sin(dot(n, vec3(9.0, 13.0, 7.0)) + uK);
  float at = fract(uT * 0.11 + uK * 0.31) * 3.2 - 1.1;
  float glint = exp(-pow((dot(vP, vec3(0.7, 0.9, 0.5)) - at + 0.12 * face) * 9.0, 2.0));
  gl_FragColor = vec4((uColor * (0.006 + 0.022 * face + 0.11 * turn * turn * turn) + vec3(0.8, 0.93, 1.0) * glint * (0.03 + 0.2 * face)) * uBright, 1.0);
  #include <colorspace_fragment>
}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
});

// Shaded round over its shallow turns, its edges left sharp.
const smooth = (geometry) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const met = new Map();
  const [a, b, sum] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const key = (i) => Math.round(p.getX(i) * 2e5) + ',' + Math.round(p.getY(i) * 2e5) + ',' + Math.round(p.getZ(i) * 2e5);
  for (let i = 0; i < p.count; i += 1) { const w = key(i); if (!met.has(w)) met.set(w, []); met.get(w).push(i); }
  const was = n.clone();
  for (let i = 0; i < p.count; i += 1) { a.fromBufferAttribute(was, i); sum.set(0, 0, 0); for (const j of met.get(key(i))) if (b.fromBufferAttribute(was, j).dot(a) > 0.68) sum.add(b); sum.normalize(); n.setXYZ(i, sum.x, sum.y, sum.z); }
  return g;
};

// A tiny sonic, lying along x.
function sonic(pen, s) {
  pen.save();
  pen.scale(s, s);
  pen.lineCap = 'round';
  pen.lineWidth = 3.4; pen.beginPath(); pen.moveTo(-13, 0); pen.lineTo(3, 0); pen.stroke();
  pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(3, 0); pen.lineTo(9, 0); pen.stroke();
  pen.lineWidth = 4.6; pen.beginPath(); pen.moveTo(9, 0); pen.lineTo(11, 0); pen.stroke();
  for (const k of [-1, 0, 1]) { pen.lineWidth = 1.1; pen.beginPath(); pen.moveTo(16, k * 2.4); pen.lineTo(19.5, k * 5); pen.stroke(); }
  pen.restore();
}
const line = (pen, points, close = false) => { pen.beginPath(); points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y))); if (close) pen.closePath(); };
const INK = '#1C2434';
// The six pictures, each in a round of radius 100.
const PICTURES = [
  // A paper bag of jelly babies.
  (pen) => {
    const baby = (x, y, c, turn) => { pen.save(); pen.translate(x, y); pen.rotate(turn); pen.fillStyle = c; pen.strokeStyle = INK; pen.lineWidth = 3; pen.beginPath(); pen.ellipse(0, 14, 13, 19, 0, 0, TAU); pen.fill(); pen.stroke(); pen.beginPath(); pen.arc(0, -12, 11, 0, TAU); pen.fill(); pen.stroke(); pen.fillStyle = 'rgba(255,255,255,0.6)'; disc(pen, -4, -15, 3); pen.fillStyle = INK; disc(pen, -3, -11, 1.5); disc(pen, 4, -11, 1.5); pen.restore(); };
    baby(-23, -34, '#D8402E', -0.3); baby(24, -32, '#58A03C', 0.3); baby(0, -42, '#F0B428', 0.03);
    pen.fillStyle = '#FBF6E8'; pen.strokeStyle = INK; pen.lineWidth = 4;
    line(pen, [[-42, -18], [-31, -10], [-20, -20], [-8, -9], [4, -19], [16, -9], [28, -19], [42, -12], [46, 58], [-46, 58]], true); pen.fill(); pen.stroke();
    pen.strokeStyle = '#D06A7C'; pen.lineWidth = 6;
    for (const x of [-29, -10, 10, 29]) { line(pen, [[x * 0.92, -4], [x, 54]]); pen.stroke(); }
  },
  // A silver cybermat.
  (pen) => {
    pen.save(); pen.rotate(-0.32);
    pen.strokeStyle = INK; pen.lineWidth = 4;
    for (let k = 7; k >= 0; k -= 1) { pen.fillStyle = k % 2 ? '#AEB8C2' : '#E2E8EC'; pen.beginPath(); pen.ellipse(-22 + k * 11, 0, 17, 32 - k * 3.4, 0, 0, TAU); pen.fill(); pen.stroke(); }
    pen.fillStyle = '#D2DAE0'; pen.beginPath(); pen.ellipse(-34, 0, 23, 29, 0, 0, TAU); pen.fill(); pen.stroke();
    for (const s of [-1, 1]) { pen.fillStyle = INK; disc(pen, -41, s * 12, 8.5); pen.fillStyle = '#E8402C'; disc(pen, -41, s * 12, 4.5); pen.beginPath(); pen.moveTo(-50, s * 18); pen.quadraticCurveTo(-68, s * 22, -72, s * 36); pen.stroke(); }
    pen.restore();
  },
  // A yo-yo on its string.
  (pen) => {
    pen.strokeStyle = INK; pen.lineWidth = 3.5;
    pen.beginPath(); pen.moveTo(0, 20); pen.quadraticCurveTo(10, -26, 0, -50); pen.stroke();
    pen.beginPath(); pen.ellipse(0, -60, 8, 10, 0, 0, TAU); pen.stroke();
    for (const [r, c] of [[41, '#C2281E'], [31, '#F2C23C'], [24, '#C2281E'], [8, '#F2E8D0']]) { pen.fillStyle = c; disc(pen, 0, 22, r); pen.beginPath(); pen.arc(0, 22, r, 0, TAU); pen.stroke(); }
    pen.strokeStyle = 'rgba(255,255,255,0.75)'; pen.lineWidth = 5; pen.beginPath(); pen.arc(0, 22, 36, 3.5, 4.5); pen.stroke();
  },
  // A baseball boot.
  (pen) => {
    pen.strokeStyle = INK; pen.lineWidth = 4; pen.fillStyle = '#C8342A';
    pen.beginPath(); pen.moveTo(-44, -52); pen.lineTo(-4, -54); pen.quadraticCurveTo(0, -12, 24, 4); pen.quadraticCurveTo(58, 10, 60, 40); pen.lineTo(-46, 40); pen.quadraticCurveTo(-38, -6, -44, -52); pen.fill(); pen.stroke();
    pen.fillStyle = '#FBF6EA';
    pen.beginPath(); pen.moveTo(34, 40); pen.quadraticCurveTo(32, 14, 44, 12); pen.quadraticCurveTo(62, 18, 62, 40); pen.closePath(); pen.fill(); pen.stroke();
    line(pen, [[-49, 38], [64, 38], [62, 54], [-48, 54]], true); pen.fill(); pen.stroke();
    pen.strokeStyle = '#C8342A'; pen.lineWidth = 3; line(pen, [[-46, 46], [61, 46]]); pen.stroke();
    pen.strokeStyle = '#FBF6EA'; pen.lineWidth = 5;
    for (let k = 0; k < 5; k += 1) { const [x, y] = [[-6, -42], [-4, -29], [1, -16], [9, -4], [20, 6]][k]; line(pen, [[x, y], [x - 16, y + 5]]); pen.stroke(); }
    pen.fillStyle = '#FBF6EA'; disc(pen, -30, -24, 9);
  },
  // A cream wireless.
  (pen) => {
    pen.strokeStyle = INK; pen.lineWidth = 4; pen.fillStyle = '#F4E4B8';
    pen.beginPath(); pen.moveTo(-60, 42); pen.lineTo(-60, -14); pen.quadraticCurveTo(-58, -42, -30, -42); pen.lineTo(30, -42); pen.quadraticCurveTo(58, -42, 60, -14); pen.lineTo(60, 42); pen.closePath(); pen.fill(); pen.stroke();
    pen.fillStyle = '#7A4A24'; pen.fillRect(-52, 42, 18, 8); pen.fillRect(34, 42, 18, 8);
    pen.fillStyle = '#A8743C'; disc(pen, -24, -2, 27); pen.beginPath(); pen.arc(-24, -2, 27, 0, TAU); pen.stroke();
    pen.lineWidth = 3; for (const y of [-16, -7, 2, 11]) { line(pen, [[-46, y], [-2, y]]); pen.stroke(); }
    pen.fillStyle = '#FFF9E4'; disc(pen, 31, -10, 20); pen.beginPath(); pen.arc(31, -10, 20, 0, TAU); pen.stroke();
    pen.strokeStyle = '#C8342A'; line(pen, [[31, -10], [42, -22]]); pen.stroke();
    pen.fillStyle = '#7A4A24'; for (const x of [18, 44]) disc(pen, x, 25, 7);
  },
  // A tin pepper pot with a key in its side.
  (pen) => {
    pen.strokeStyle = INK; pen.lineWidth = 4;
    pen.fillStyle = '#C89A3A'; pen.beginPath(); pen.ellipse(52, 16, 7, 11, 0, 0, TAU); pen.fill(); pen.stroke(); line(pen, [[30, 16], [45, 16]]); pen.stroke();
    pen.fillStyle = '#4A7CA8'; line(pen, [[-24, -8], [24, -8], [40, 54], [-40, 54]], true); pen.fill(); pen.stroke();
    pen.fillStyle = '#C89A3A'; line(pen, [[-23, -30], [23, -30], [26, -8], [-26, -8]], true); pen.fill(); pen.stroke();
    pen.fillStyle = '#4A7CA8'; pen.beginPath(); pen.arc(0, -40, 21, Math.PI, 0); pen.lineTo(22, -30); pen.lineTo(-22, -30); pen.closePath(); pen.fill(); pen.stroke();
    line(pen, [[-14, -49], [-44, -55]]); pen.stroke(); pen.fillStyle = '#F4E8C8'; disc(pen, -46, -55, 6); pen.beginPath(); pen.arc(-46, -55, 6, 0, TAU); pen.stroke();
    line(pen, [[-22, -17], [-52, -10]]); pen.stroke(); line(pen, [[-56, -16], [-50, -4]]); pen.stroke();
    pen.fillStyle = '#F2C860'; for (let r = 0; r < 3; r += 1) for (let c = -1.5; c < 2; c += 1) disc(pen, c * (13 + r * 3), 6 + r * 18, 4.6);
    pen.fillStyle = '#E8402C'; for (const x of [-13, 13]) disc(pen, x, -62, 4);
  },
];
const GROUND = ['#C9786E', '#1F4474', '#8CC0B0', '#E2BE68', '#2A665E', '#D08A52'];

// A feather, drawn barb by barb.
const feather = (light) => canvasTex(128, 256, (pen, w, h) => {
  pen.lineCap = 'round';
  for (const pass of [0, 1]) for (let k = 0; k < 74; k += 1) for (const s of [-1, 1]) {
    const u = k / 74;
    const y = 14 + u * 176;
    const long = 38 * Math.sin(Math.PI * Math.min(1, 0.015 + u * 0.97)) ** 0.75 * (0.9 + 0.1 * hash(k + s));
    if (hash(k * 3 + s) > 0.95) continue;
    pen.strokeStyle = pass ? (light ? '#FFFFFF' : '#0C0A14') : (light ? 'rgba(150,200,255,0.6)' : '#9C86E0');
    pen.lineWidth = pass ? 2.4 : 5;
    pen.beginPath(); pen.moveTo(w / 2, y + 16); pen.quadraticCurveTo(w / 2 + s * long * 0.6, y + 10, w / 2 + s * long * (pass ? 0.93 : 1), y - 8); pen.stroke();
  }
  pen.strokeStyle = light ? '#FFF2D0' : '#B8A4F0'; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(w / 2, 14); pen.lineTo(w / 2, h - 8); pen.stroke();
});

export default {
  id: 'keytotime',
  area: 'library',
  place: 'on the floor of the round room at the end of the further aisle, by the lectern',
  line: 'Six of six, some assembly required',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const bronze = worn('#6C4627', 0.27, 0.92, 1.6);
    bronze.envMapIntensity = 1.35;
    if (LOW) bronze.emissiveIntensity = 1.6;
    else { bronze.emissive.set('#5A3414'); bronze.emissiveIntensity = 0.12; }
    const brass = metals.brass();
    shade(g, 0.088, 0.088, 0.8);
    // The foot: a lip, a slope for the plaques, a dished top.
    put(g, lathe([[0, 0], [0.081, 0, 1], [0.0845, 0.0015], [0.085, 0.003, 1], [0.085, 0.0095, 1], [0.0835, 0.0112], [0.0815, 0.012, 1], [0.0795, 0.0125, 1], [0.057, 0.0335, 1], [0.0555, 0.0355], [0.053, 0.036, 1], [0.045, 0.036, 1], [0.043, 0.034], [0.03, 0.0318], [0.016, 0.0325], [0.012, 0.036], [0.0075, 0.043], [0.0052, 0.05], [0.0068, 0.0535], [0.004, 0.057], [0, 0.058]], 42, 2), bronze);
    // Its engraved top.
    const rings = canvasTex(512, 512, (pen, w) => {
      pen.fillStyle = '#4A3018'; pen.fillRect(0, 0, w, w);
      pen.translate(w / 2, w / 2); pen.strokeStyle = '#C89A54';
      for (const [r, l] of [[250, 4], [214, 3], [120, 5], [104, 2]]) { pen.lineWidth = l; pen.beginPath(); pen.arc(0, 0, r, 0, TAU); pen.stroke(); }
      for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; const r = k % 6 ? 236 : 218; pen.lineWidth = k % 6 ? 2 : 4; line(pen, [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * 248, Math.sin(a) * 248]]); pen.stroke(); }
      for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + 0.3; const [x, y, r] = [Math.cos(a) * 166, Math.sin(a) * 166, 24 + 16 * hash(k)]; pen.lineWidth = 3; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); pen.beginPath(); pen.arc(x, y, r * 0.55, a, a + 4.2); pen.stroke(); pen.fillStyle = '#C89A54'; disc(pen, x + r * Math.cos(a + 2), y + r * Math.sin(a + 2), 6); line(pen, [[x, y], [Math.cos(a + 1.05) * 166, Math.sin(a + 1.05) * 166]]); pen.stroke(); }
    });
    put(g, new THREE.RingGeometry(0.0125, 0.0432, 56, 1).rotateX(-Math.PI / 2), mat('#FFFFFF', { map: rings, rough: 0.34, metal: 0.85 }), [0, 0.0345, 0]);
    // The plaques, enamel in a bezel, on the slope before each arm.
    const atlas = canvasTex(768, 512, (pen) => {
      for (let k = 0; k < SEGMENTS; k += 1) {
        pen.save(); pen.translate(128 + 256 * (k % 3), 128 + 256 * (k >> 1 > 1 || k > 2 ? 1 : 0));
        pen.beginPath(); pen.rect(-128, -128, 256, 256); pen.clip();
        pen.fillStyle = '#B98F48'; pen.fillRect(-128, -128, 256, 256);
        pen.strokeStyle = '#33200C'; pen.lineWidth = 2.5; pen.beginPath(); pen.arc(0, 0, 123, 0, TAU); pen.stroke();
        for (let n = 0; n < 6; n += 1) { pen.save(); pen.rotate((n / 6) * TAU + Math.PI / 6); pen.translate(0, -114.5); sonic(pen, 1.05); pen.restore(); }
        pen.fillStyle = GROUND[k]; disc(pen, 0, 0, 105);
        const shine = pen.createRadialGradient(-30, -40, 10, 0, 0, 98);
        shine.addColorStop(0, 'rgba(255,255,255,0.28)'); shine.addColorStop(0.7, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(20,10,0,0.32)');
        pen.fillStyle = shine; disc(pen, 0, 0, 105);
        pen.strokeStyle = '#33200C'; pen.lineWidth = 4; pen.beginPath(); pen.arc(0, 0, 105, 0, TAU); pen.stroke();
        pen.save(); pen.scale(1.34, 1.34); PICTURES[k](pen); pen.restore();
        pen.restore();
      }
    });
    const bezels = [];
    const slope = Math.atan2(0.0225, 0.021);
    const plaques = AZ.map((az, k) => {
      const dome = new THREE.SphereGeometry(0.05, 32, 3, 0, TAU, 0, 0.292).rotateX(Math.PI / 2).translate(0, 0, -0.0479);
      const [p, uv] = [dome.attributes.position, dome.attributes.uv];
      for (let i = 0; i < p.count; i += 1) uv.setXY(i, (k % 3 + 0.5 + p.getX(i) / 0.0296) / 3, 1 - ((k > 2 ? 1 : 0) + 0.5 - p.getY(i) / 0.0296) / 2);
      const at = new THREE.Matrix4().makeRotationY(az).multiply(new THREE.Matrix4().makeTranslation(0, 0.0236, 0.0688)).multiply(new THREE.Matrix4().makeRotationX(slope - Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(1.06, 1.06, 1.06));
      bezels.push(new THREE.TorusGeometry(0.0153, 0.0011, 4, 30).applyMatrix4(at));
      for (const a of [0.8, 2.35, 3.93, 5.5]) bezels.push(new THREE.SphereGeometry(0.0011, 6, 4).translate(Math.cos(a) * 0.0172, Math.sin(a) * 0.0172, 0).applyMatrix4(at));
      const m = mat('#FFFFFF', { map: atlas, rough: 0.22, metal: 0.12, shine: 0.8 });
      m.emissive.set('#FFFFFF'); m.emissiveMap = atlas; m.emissiveIntensity = 0.2;
      return put(g, dome.applyMatrix4(at), m);
    });
    // What each gleams with when its crystal is asked for.
    const gleams = AZ.map((az) => halo(g, '#9CD0FF', 0.075, [Math.sin(az) * 0.074, 0.028, Math.cos(az) * 0.074], 0));
    // The arms: two cheeks and a finger between them, on pins.
    const bone = (long, a, b, thick, x) => { const s = new THREE.Shape(); s.absarc(0, 0, a, Math.PI, TAU, false); s.absarc(0, long, b, 0, Math.PI, false); s.closePath(); return smooth(cut(s, thick, 0.0006, 5)).rotateY(-Math.PI / 2).translate(x, 0, 0); };
    const pin = (r, long, y) => new THREE.CylinderGeometry(r, r, long, 14).rotateZ(Math.PI / 2).translate(0, y, 0);
    const lower = join([bone(0.055, 0.0062, 0.005, 0.0022, 0.0047), bone(0.055, 0.0062, 0.005, 0.0022, -0.0025), pin(0.0032, 0.0116, 0), pin(0.0027, 0.0114, 0.055), pin(0.0016, 0.007, 0.028), new THREE.SphereGeometry(0.0062, 10, 5).scale(1.25, 0.9, 1).translate(0, -0.0035, 0)].map((x) => (x.index ? x.toNonIndexed() : x)));
    const claw = new THREE.Shape();
    claw.absarc(0, 0, 0.0046, Math.PI, TAU, false);
    claw.quadraticCurveTo(0.0085, 0.03, -0.0015, 0.0505);
    claw.quadraticCurveTo(-0.004, 0.0535, -0.005, 0.0505);
    claw.quadraticCurveTo(0.0015, 0.028, -0.0046, 0);
    const upper = join([smooth(cut(claw, 0.0042, 0.0009, 7)).rotateY(-Math.PI / 2).translate(0.0021, 0, 0), new THREE.SphereGeometry(0.0029, 12, 7).translate(0, 0.051, -0.0034)].map((x) => (x.index ? x.toNonIndexed() : x)));
    const arms = AZ.map((az) => {
      const stand = group(g, [0, 0, 0], [0, az, 0]);
      const root = group(stand, [0, 0.0385, 0.049]);
      put(root, lower, bronze);
      const elbow = group(root, [0, 0.055, 0]);
      put(elbow, upper, bronze);
      return { root, elbow, feel: 0, turn: 0 };
    });
    put(g, join(bezels.map((x) => (x.index ? x.toNonIndexed() : x))), brass);
    // A star in the rim for each time it has been made whole and let go.
    const star = [];
    for (let k = 0; k < 7; k += 1) {
      const a = Math.ceil(k / 2) * (k % 2 ? -1 : 1) * 0.092;
      const tip = (n) => { const r = n % 2 ? 0.0015 : 0.0034; const b = (n / 10) * TAU; return new THREE.Vector3(Math.sin(b) * r, 0.0063 + Math.cos(b) * r, 0.08525).applyAxisAngle(new THREE.Vector3(0, 1, 0), a); };
      const mid = new THREE.Vector3(0, 0.0063, 0.0856).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      for (let n = 0; n < 10; n += 1) star.push(...mid.toArray(), ...tip(n + 1).toArray(), ...tip(n).toArray());
    }
    const starShape = new THREE.BufferGeometry();
    starShape.setAttribute('position', new THREE.Float32BufferAttribute(star, 3));
    starShape.computeVertexNormals();
    const stars = put(g, starShape, mat('#FFD88A', { rough: 0.2, metal: 0.8, flat: true, side: THREE.DoubleSide, glow: '#E8A030', power: 0.45 }));
    let times = keep('keytotime') ?? 0;
    const engrave = () => { starShape.setDrawRange(0, Math.min(7, times) * 30); stars.visible = times > 0; };
    engrave();
    // The segments, and a line of light where each is wanted.
    const turning = group(g, [0, UP, 0]);
    const cube = group(turning);
    cube.quaternion.copy(TILT);
    const glow = halo(g, '#6FB8FF', 0.26, [0, UP, 0], 0);
    const pieces = DIRS.map((d, k) => {
      const m = put(cube, segmentShape(k), ice(), d.clone().multiplyScalar(APART).toArray(), [0, 0, 0], S);
      const [i, j] = [0, 1, 2].filter((n) => n !== k >> 1);
      const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const c = d.clone().multiplyScalar(0.5); c.setComponent(i, a / 2); c.setComponent(j, b / 2); return c; });
      const heart = new THREE.Vector3(0.06, -0.04, 0.05);
      const wire = new THREE.Mesh(edges(corner.flatMap((c, n) => [[c, corner[(n + 1) % 4]], [c, heart]])), lit('#8CC8FF', 1, { transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
      wire.scale.setScalar(S);
      wire.position.copy(d).multiplyScalar(APART);
      wire.raycast = () => {};
      cube.add(wire);
      const ghost = put(cube, m.geometry, ghostly(k), wire.position.toArray(), [0, 0, 0], S);
      ghost.raycast = () => {};
      return { m, wire, ghost, faint: 1, here: 0, white: HOMES[k].x > 0, sought: 0, path: null, blue: m.material.color.clone(), own: m.material.emissive.clone() };
    });
    // What goes out over the floor when it closes.
    const sheen = canvasTex(256, 256, (pen, w) => { const s = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [t, a] of [[0, 0], [0.6, 0.05], [0.86, 0.35], [0.93, 1], [0.97, 0.3], [1, 0]]) s.addColorStop(t, 'rgba(255,255,255,' + a + ')'); pen.fillStyle = s; pen.fillRect(0, 0, w, w); });
    const ripple = put(g, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), lit('#A8DCFF', 1, { map: sheen, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 0.003, 0], [0, 0, 0], 0.01);
    const shell = put(g, new THREE.SphereGeometry(1, 44, 8, 0, TAU, 0, Math.PI / 2), lit('#7FC4FF', 1, { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [0, 0.002, 0], [0, 0, 0], 0.01);
    for (const m of [ripple, shell]) { m.raycast = () => {}; m.visible = false; }
    const spread = (p, wide, strong, x = 0, z = 0) => { ripple.visible = p < 1; ripple.position.set(x, 0.003, z); ripple.scale.setScalar(0.01 + wide * out(p)); ripple.material.opacity = strong * (1 - p) ** 1.4; };
    // Dust in its light.
    const N = 46;
    const dust = motes(g, N, '#CFE8FF');
    // The two who ask.
    const askers = [true, false].map((light, k) => {
      const f = group(g);
      const m = put(f, new THREE.PlaneGeometry(0.03, 0.06, 6, 10), new THREE.MeshBasicMaterial({ map: feather(light), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false }));
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 1) p.setZ(i, 0.006 * (p.getY(i) / 0.03) ** 2 + 0.25 * Math.abs(p.getX(i)));
      m.raycast = () => {};
      const h = halo(f, light ? '#FFF0D0' : '#7A5CE0', 0.09, [0, 0, 0], 0);
      return { f, m, h, side: k ? -1 : 1, plead: 0 };
    });
    const state = { stage: 0, first: true, count: 0, spin: 0.35, speed: 0.22, close: 0, shut: 0, split: 0, ask: 0, wantAsk: 0, still: false, flash: 0, drift: 0, orbit: 0, slump: 0 };
    const all = () => pieces.every((p) => p.here);
    const tmp = new THREE.Vector3();
    const note = (k, o = {}) => sounds.struck(392 * 2 ** (NOTES[k] / 12), { of: 'glass', level: 0.045, len: 2, ...o });

    // One flies in from somewhere up among the shelves, and rings as it takes its place.
    const welcome = (k, wait) => {
      const p = pieces[k];
      p.here = 1;
      p.path = (v) => v.set(0, 9, 0);
      sounds.tone(1568, { at: wait, to: 392 * 2 ** (NOTES[k] / 12), len: 1.5, level: 0.025, attack: 0.5, vib: [9, 14] });
      play.go(1.7, (q) => {
        const e = out(q);
        p.path = q < 1 ? (v) => v.set(Math.sin(AZ[k] + 5 * (1 - e)), 0, Math.cos(AZ[k] + 5 * (1 - e))).multiplyScalar(0.2 * (1 - e)).addScaledVector(HOMES[k], APART * (1 + 2 * (1 - e))).setY(HOMES[k].y * APART + 0.5 * (1 - e) ** 1.5) : null;
        p.m.rotation.set((1 - e) * 5, (1 - e) * 7, 0);
        if (q === 1) { p.m.rotation.set(0, 0, 0); state.flash = 1; note(k, { level: 0.07, len: 3 }); note(k, { at: 0.14, level: 0.025, len: 2 }); }
      }, wait);
      play.go(0.8, (q) => { arms[k].feel = 0.6 * bump(q); }, wait + 1.5);
      play.go(1.4, (q) => { p.sought = bump(q); }, wait + 1.5);
    };

    // The arms feel about for what is not there.
    const feelAbout = (ctx) => {
      const missing = pieces.map((p, k) => k).filter((k) => !pieces[k].here);
      missing.sort((a, b) => AZ[a] - AZ[b]);
      if (state.count % 2 === 0) missing.reverse();
      missing.forEach((k, n) => {
        const wait = 0.15 + n * 0.42;
        play.go(1.15, (q) => { pieces[k].sought = bump(q) ** 0.6; arms[k].feel = bump(q) * (0.8 + 0.35 * Math.sin(q * 19)); arms[k].turn = 0.3 * Math.sin(q * TAU * 1.5) * bump(q); }, wait);
        sounds.click(wait, 0.022, 1500); sounds.click(wait + 0.3, 0.016, 1900);
        sounds.air(2400, { at: wait + 0.1, to: 900, len: 0.5, level: 0.012, attack: 0.15 });
      });
      const end = 0.5 + missing.length * 0.42;
      // The chord, with holes in it where they should be.
      pieces.forEach((p, k) => { if (p.here) note(k, { at: end + k * 0.045, level: 0.04, len: 2.4 }); });
      sounds.tone(98, { at: end, to: 92, len: 1.6, level: 0.05, wave: 'triangle', attack: 0.05 });
      play.go(1.5, (q) => { state.slump = bump(q); }, end);
      if (state.count % 3 === 2) play.go(1.4, (q) => { arms.forEach((a, k) => { a.feel = 0.55 * bump(clamp(q * 2.4 - k * 0.24)); }); }, end + 0.5);
      if (ctx.sonic) ctx.say?.('Right tool, wrong end of the ship');
      else if (state.count % 3 === 2) ctx.say?.('It is drumming its fingers at you');
    };

    const whole = (ctx) => {
      play.go(1.3, (q) => { state.close = q < 0.25 ? -0.35 * bump(q * 2) : mix(-0.35, 1, ease((q - 0.25) / 0.75)); state.shut = q < 0.35 ? -0.5 * ease(q / 0.35) : mix(-0.5, 1, ((q - 0.35) / 0.65) ** 3); state.speed = 0.22 + 5 * ease(q); });
      sounds.ratchet(9, 0.12, { level: 0.02, f: 1500, more: 0.88 });
      sounds.tone(98, { to: 196, len: 1.3, level: 0.05, attack: 0.9, wave: 'triangle' });
      play.at(1.3, () => {
        state.flash = 2.2;
        for (const [f, l, n] of [[98, 0.12, 5], [196, 0.09, 4.5], [294, 0.05, 4], [494, 0.03, 3]]) sounds.struck(f, { level: l, len: n });
        pieces.forEach((p, k) => note(k, { at: 0.02 * k, level: 0.02, len: 2.5 }));
      });
      play.go(1.5, (q) => { state.speed = 5.2 * (1 - ease(q)); spread(q, 1.5, 1); shell.visible = q < 1; shell.scale.setScalar(0.05 + 1.35 * out(q)); shell.material.opacity = 0.3 * (1 - q) ** 1.6; }, 1.3);
      play.at(2.8, (p) => { state.still = true; state.speed = 0; ctx.tell('still', ctx.t); ctx.say?.('Listen'); });
      sounds.tone(2349, { at: 2.8, len: 6, level: 0.014, attack: 0.4 });
      sounds.tone(2352, { at: 2.8, len: 6, level: 0.008, attack: 1.2 });
      play.at(8.8, () => { state.still = false; state.flash = 0.8; sounds.click(0, 0.05, 1200); sounds.thud(0.02, 0.06, 110); sounds.ratchet(5, 0.2, { at: 0.2, level: 0.018, f: 2200 }); });
      play.go(1.6, (q) => { state.speed = 0.5 * ease(q); }, 8.8);
    };

    const argue = (ctx) => {
      state.wantAsk = 1;
      // It turns an edge to whoever has just touched it, one half white to the right of it and one black to
      // the left, and is all but still there, to be looked at.
      const eye = Math.atan2(ctx.eye.x, ctx.eye.z);
      const third = TAU / 3;
      state.orbit = eye - 0.5;                      // each begins on its own side
      const from = state.spin;
      const left = eye - AZ[HOMES.findIndex((h) => h.y > 0)] + third / 2 - from - 0.35;
      const turn = 0.35 + (((left % third) + third) % third);
      const across = AZ.map((az) => { const a = az + from + turn - eye; return Math.sin(a) + 0.05 * Math.cos(a); });
      const least = [...across].sort((a, b) => b - a)[2];
      pieces.forEach((p, k) => { p.white = across[k] >= least; });
      state.speed = 0;
      play.go(1.7, (q) => { state.spin = from + turn * ease(q); if (q === 1) state.speed = 0.03; });
      play.go(1.4, (q) => { state.split = ease(q); });
      sounds.tone(660, { to: 990, len: 1.2, level: 0.025, attack: 0.4 });
      sounds.tone(165, { to: 110, len: 1.2, level: 0.05, attack: 0.4, wave: 'triangle' });
      // Each puts the case, waits its turn, and puts it again a little sooner.
      let at = 1.3;
      [[0, [0, 4, 7, 5]], [1, [0, -2, 3, 0]], [0, [7, 9, 7, 12]], [1, [3, 2, 0, -5]], [0, [12, 11, 12]], [1, [0, -1, 0]], [0, [14, 12]], [1, [2, 0]]].forEach(([who, words], n) => {
        const step = 0.17 - n * 0.008;
        words.forEach((w, k) => { const f = (who ? 247 : 740) * 2 ** (w / 12); sounds.tone(f, { at: at + k * step, to: f * (k === words.length - 1 ? 1.12 : 0.97), len: step * 1.25, level: who ? 0.05 : 0.028, wave: 'triangle', attack: 0.03, vib: [6, f * 0.012], band: 1500 }); });
        const long = words.length * step + 0.15;
        play.go(long, (q) => { askers[who].plead = bump(q); }, at);
        at += long;
      });
    };

    const letGo = (ctx) => {
      state.wantAsk = 0;
      sounds.air(900, { to: 260, len: 1.6, level: 0.05, attack: 0.5, q: 0.8 });
      sounds.tone(392, { to: 262, len: 1.5, level: 0.03, attack: 0.3 });
      play.go(1.4, (q) => { state.split = 1 - ease(q); state.shut = 1 - 2.4 * back(q); state.close = 1 - 1.5 * ease(q); state.speed = mix(0.03, 0.22, ease(q)); });
      const order = [3, 0, 5, 1, 4, 2];
      order.forEach((k, n) => {
        const p = pieces[k];
        const wait = 1.5 + n * 0.5;
        play.go(1.25, (q) => {
          const rise = ease(Math.min(1, q / 0.45));
          const fall = Math.max(0, (q - 0.35) / 0.65) ** 2;
          p.path = (v) => v.copy(HOMES[k]).setY(0).normalize().multiplyScalar(APART * 2 + 0.085 * rise).setY(mix(HOMES[k].y * APART * 2.4, 0.055, rise) - 0.235 * fall);
          p.m.rotation.set(q * 4 * rise, q * 5 * rise, 0);
          p.go = 1 - ease(clamp((q - 0.86) / 0.14));
          if (q === 1) { p.here = 0; p.path = null; p.go = 1; p.m.rotation.set(0, 0, 0); }
        }, wait);
        note(SEGMENTS - 1 - n, { at: wait + 1.1, level: 0.045, len: 1.6 });
        play.go(0.9, (q) => { const a = AZ[k] + state.spin; spread(q, 0.075, 0.9, Math.sin(a) * 0.098, Math.cos(a) * 0.098); }, wait + 1.1);
        play.go(0.8, (q) => { arms[k].feel = -0.5 * bump(q); }, wait + 0.1);
      });
      play.at(6, () => {
        times += 1;
        keep('keytotime', times);
        engrave();
        state.stage = 0;
        ctx.say?.('Best not kept in one place');
        sounds.ratchet(5, 0.07, { level: 0.03, f: 3800 }); sounds.struck(1568, { at: 0.42, level: 0.04, of: 'glass' });
      });
      play.go(1.2, (q) => { state.close = mix(-0.5, 0, ease(q)); state.shut = mix(-1.4, 0, ease(q)); stars.material.emissiveIntensity = 0.45 + 2.5 * bump(q); }, 6);
      // Told at once, so that a visit cut short leaves nothing half done.
      unfree();
      state.leaving = true;
      play.at(5.9, () => { state.leaving = false; });
    };

    return {
      group: g,
      line: () => {
        if (state.stage === 1) return 'Whole. Somebody is bound to ask for it';
        if (state.stage === 2) return 'Both sides have a point. Choose';
        const n = pieces.reduce((s, p) => s + p.here, 0);
        if (n === 6) return 'All six. Are you sure?';
        if (n === 5) return '5 of 6. The last one is enjoying this';
        return n ? n + ' of 6. The rest are pretending' : WORDS[0] + ' of 6. All of them are pretending';
      },
      click(part, ctx) {
        if (play.busy) return;
        state.count += 1;
        if (!all()) { feelAbout(ctx); return; }
        state.stage += 1;
        if (state.stage === 1) whole(ctx);
        else if (state.stage === 2) argue(ctx);
        else letGo(ctx);
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const d = Math.min(dt, 0.1);
        const have = freedNow();
        if (state.first) { state.first = false; pieces.forEach((p, k) => { p.here = have.has(k) ? 1 : 0; p.faint = p.here ? 0.2 : 1; }); }
        if (!state.leaving && !play.busy) { let n = 0; for (let k = 0; k < SEGMENTS; k += 1) if (have.has(k) && !pieces[k].here) { welcome(k, 0.2 + n * 0.55); n += 1; } }
        const go = state.still ? 0 : 1;
        state.spin += d * state.speed;
        state.drift += d * go;
        state.orbit += d * go * 0.75;
        state.flash *= Math.exp(-d * 1.6);
        state.ask += (state.wantAsk - state.ask) * (1 - Math.exp(-d * 2.2));
        turning.rotation.y = state.spin;
        turning.position.y = UP + 0.0016 * Math.sin(state.drift * 1.1);
        let n = 0;
        pieces.forEach((p, k) => {
          n += p.here;
          const apart = APART * (1 - state.shut);
          p.m.visible = p.here > 0;
          p.wire.visible = !p.path;
          p.wire.position.copy(DIRS[k]).multiplyScalar(p.here ? apart : APART);
          if (p.path) p.m.position.copy(p.path(tmp).applyQuaternion(BACK));
          else p.m.position.copy(DIRS[k]).multiplyScalar(apart + 0.0008 * Math.sin(state.drift * 1.4 + k * 1.9) * (1 - clamp(state.shut)));
          p.m.scale.setScalar(Math.max(1e-4, S * (p.go ?? 1)));
          const white = p.white;
          p.m.material.color.copy(p.blue).lerp(tmp2.set(white ? '#FFFFFF' : '#07060C'), state.split);
          p.m.material.emissive.copy(p.own).lerp(tmp2.set(white ? '#8C8478' : '#0A0618'), state.split);
          p.m.material.emissiveIntensity = 0.62 + 0.12 * Math.sin(state.drift * 1.7 + k) + 0.55 * state.flash + 0.9 * p.sought + 0.25 * state.split;
          p.m.material.opacity = 0.72 + 0.23 * state.split;
          p.wire.material.opacity = (p.here ? (p.path ? 0 : 0.6 * (1 - 0.75 * state.split)) : 0.4 + 0.08 * Math.sin(state.drift * 1.3 + k)) + 0.6 * p.sought;
          plaques[k].material.emissiveIntensity = 0.3 + 0.05 * Math.sin(state.drift * 0.9 - AZ[k] * 2) + 0.75 * p.sought;
          gleams[k].material.opacity = 0.55 * p.sought;
          p.faint += ((p.here && !p.path ? 0.2 * (1 - state.split) : 1) - p.faint) * (1 - Math.exp(-d * 3));
          p.ghost.visible = p.faint > 0.01;
          p.ghost.position.copy(p.wire.position);
          p.ghost.material.uniforms.uT.value = state.drift;
          p.ghost.material.uniforms.uBright.value = p.faint * (0.5 + 0.08 * Math.sin(state.drift * 1.3 + k) + 1.3 * p.sought);
          const a = arms[k];
          const feel = a.feel - 0.22 * state.slump;
          a.root.rotation.x = 0.62 - 0.12 * state.close - 0.1 * feel + 0.008 * Math.sin(state.drift * 0.8 + k);
          a.root.rotation.z = a.turn;
          a.elbow.rotation.x = -0.93 - 0.13 * state.close - 0.42 * feel;
        });
        glow.position.y = turning.position.y;
        glow.material.opacity = Math.min(0.9, (0.13 + 0.035 * n) * (1 - 0.6 * state.split) + 0.3 * state.flash);
        glow.scale.setScalar(0.24 + 0.1 * Math.min(1.5, state.flash));
        for (let k = 0; k < N; k += 1) {
          const [h, i] = [hash(k * 3.7), hash(k * 5.3)];
          const a = h * TAU + state.drift * (0.1 + 0.16 * i);
          const r = 0.05 + 0.085 * hash(k * 7.1) + 0.006 * Math.sin(state.drift * 0.7 + k);
          dust.set(k, Math.sin(a) * r, 0.055 + 0.15 * ((i + state.drift * 0.012 * (0.4 + h)) % 1), Math.cos(a) * r, 0.0026 + 0.0026 * h, (0.25 + 0.05 * n) * (state.still ? 1.5 : 0.65 + 0.35 * Math.sin(state.drift * 2 + k * 2.4)));
        }
        dust.done();
        for (const a of askers) {
          const o = state.orbit + (a.side > 0 ? Math.PI / 2 : -Math.PI / 2);
          const r = 0.118 - 0.03 * a.plead + 0.06 * (1 - state.ask);
          a.f.visible = state.ask > 0.01;
          a.f.position.set(Math.sin(o) * r, UP + 0.014 + 0.01 * Math.sin(state.drift * 1.6 + a.side) + 0.022 * a.plead + 0.12 * (1 - state.ask), Math.cos(o) * r);
          // Always broad side to whoever is looking, bowing toward the cube when it speaks.
          a.f.rotation.set(0, Math.atan2(ctx.eye.x - a.f.position.x, ctx.eye.z - a.f.position.z), a.side * 0.24 * Math.sin(state.drift * 1.2) + 0.5 * a.plead * Math.sign(Math.sin(o) || 1));
          a.m.material.opacity = state.ask;
          a.h.material.opacity = state.ask * (0.28 + 0.4 * a.plead);
        }
      },
    };
  },
};
const tmp2 = new THREE.Color();
