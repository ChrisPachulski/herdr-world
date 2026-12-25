// The stuff detector: a thing built out of what was to hand on a workbench, a tape recorder, an
// earpiece, a kitchen funnel, a bicycle bell, a bulb and a school compass, with sticking plaster where it
// matters. The first click winds it up, and it looks everywhere at once. The second, and it goes still,
// points at the nearest thing not yet found, dings (the nearer the faster) and prints where that lies.
// The third, and it gets too hot and boils the egg that stands in its funnel. The next round has a new egg.
import { THREE, mat, metals, stuffs, glass, lathe as turnedOn, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, hash, mix, ease, out, bump, clamp, crew, block, TAU, lit, cut, shape, roundRect, circle, gear } from './craft.js';

const BASE = 0.018;                                 // the top of its board
const LONG = 0.178;                                 // the paper strip, all out
const PAPER = 0.019;                                // and how wide it is
const EGGS = ['#D9A070', '#EFDCC0', '#B97B50', '#BCD2C8'];

// Small things need fewer sides than the bench gives them.
const lathe = (profile, sides = 32, fine = 1) => { const small = Math.max(...profile.map(([r]) => r)) < 0.0125; return turnedOn(profile, Math.round(sides * (small ? 0.5 : 0.72)), fine); };
// A wire bent through some points.
const wire = (points, r = 0.0008, fine = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), Math.round(fine * 0.65), r, 5);
// A wire wound in a coil from one point to another, its ends straight.
function coil(a, b, r, turns, thick = 0.0007) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const along = to.clone().sub(from).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(along).normalize();
  const up = along.clone().cross(side);
  const n = turns * 9;
  const points = Array.from({ length: n + 1 }, (_, k) => {
    const [u, w] = [k / n, (k / 9) * TAU];
    const wide = r * clamp(Math.min(u, 1 - u) * 12);
    return from.clone().lerp(to, u).addScaledVector(side, Math.cos(w) * wide).addScaledVector(up, Math.sin(w) * wide);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 8, thick, 3);
}

export default {
  id: 'detector',
  area: 'under',
  place: 'on the workbench under the floor, among the solder',
  line: 'It finds things. It also does eggs',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const [brass, steel, silver, iron, copper] = [metals.brass(), metals.steel(), metals.silver(), metals.iron(), metals.copper()];
    const bakelite = mat('#21140F', { rough: 0.24, shine: 1.5 });
    const red = mat('#8E1408', { rough: 0.5, shine: 0.35 });
    shade(g, 0.13, 0.085, 0.75);
    const still = crew(g);

    // The board, on four rubber feet, with a brass screw at each corner.
    still.put(stuffs.oak(), block(0.236, 0.013, 0.152, 0.0022), [0, 0.0115, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      still.put(bakelite, new THREE.CylinderGeometry(0.007, 0.008, 0.006, 24), [x * 0.1, 0.003, z * 0.06]);
      still.put(brass, lathe([[0.0034, 0, 1], [0.0032, 0.0008], [0.0016, 0.0015], [0, 0.0016]], 20), [x * 0.111, BASE, z * 0.069]);
      still.put(iron, new THREE.BoxGeometry(0.005, 0.0003, 0.0007), [x * 0.111, BASE + 0.0016, z * 0.069], [0, hash(x + z * 3) * 3, 0]);
    }

    // The tape recorder: a two-tone case leant back so that its reels are seen, five keys, a grille.
    const deck = group(g, [-0.056, BASE + 0.0012, -0.034], [0.42, 0, 0]);
    const tape = crew(deck);
    const cream = mat('#D9CBA6', { rough: 0.42 });
    tape.put(mat('#4F7473', { rough: 0.45 }), block(0.096, 0.024, 0.064, 0.004), [0, 0.018, 0]);
    tape.put(cream, block(0.09, 0.003, 0.058, 0.0013), [0, 0.0308, 0]);
    for (let k = 0; k < 5; k += 1) tape.put(k === 4 ? red : bakelite, block(0.0092, 0.005, 0.009, 0.0012), [-0.022 + k * 0.011, 0.0335, 0.022]);
    tape.put(steel, block(0.016, 0.005, 0.0085, 0.0012), [0, 0.034, 0.0085]);
    for (const k of [-1, 1]) {
      tape.put(steel, new THREE.CylinderGeometry(0.0015, 0.0015, 0.006, 16), [k * 0.013, 0.0345, 0.0105]);
      tape.put(steel, new THREE.CylinderGeometry(0.0195, 0.0195, 0.0008, 48), [k * 0.0225, 0.0326, -0.0065]);
    }
    tape.put(mat('#4A2C18', { rough: 0.3 }), wire([[-0.037, 0.0348, 0.004], [-0.013, 0.0348, 0.0125], [0, 0.0348, 0.0125], [0.013, 0.0348, 0.0125], [0.037, 0.0348, 0.004]], 0.0006, 12));
    tape.done();
    // It leans on a block of wood somebody sawed for it.
    still.put(stuffs.walnut(), block(0.07, 0.026, 0.014, 0.0015), [-0.056, BASE + 0.013, -0.057]);
    const spool = cut(shape(new THREE.Shape().absarc(0, 0, 0.0188, 0, TAU, false), [circle(0.0022), ...[0, 1, 2].map((k) => circle(0.0052, Math.cos((k / 3) * TAU) * 0.0108, Math.sin((k / 3) * TAU) * 0.0108))]), 0.0011, 0, 10).rotateX(-Math.PI / 2);
    const reels = [-1, 1].map((k) => {
      const r = group(deck, [k * 0.0225, 0.0332, -0.0065]);
      const c = crew(r);
      c.put(mat('#4A2C18', { rough: 0.3 }), new THREE.CylinderGeometry(k < 0 ? 0.0165 : 0.0125, k < 0 ? 0.0165 : 0.0125, 0.0026, 30), [0, 0.0014, 0]);
      c.put(cream, new THREE.CylinderGeometry(0.0068, 0.0068, 0.0032, 32), [0, 0.0016, 0]);
      c.put(silver, spool, [0, 0.003, 0]);
      c.put(brass, lathe([[0.003, 0, 1], [0.003, 0.002], [0.0018, 0.003], [0, 0.0031]], 20), [0, 0.0038, 0]);
      c.done();
      return r;
    });

    // The picture postcard, in a bulldog clip on a bent wire.
    const view = canvasTex(384, 256, (pen, w, h) => {
      const sky = pen.createLinearGradient(0, 0, 0, h * 0.6);
      sky.addColorStop(0, '#5FA3BE'); sky.addColorStop(1, '#F6DDAE');
      pen.fillStyle = '#F4EBD6'; pen.fillRect(0, 0, w, h);
      pen.fillStyle = sky; pen.fillRect(14, 14, w - 28, h * 0.55);
      pen.fillStyle = '#2F7F8C'; pen.fillRect(14, h * 0.52, w - 28, h * 0.2);
      pen.strokeStyle = '#D8EDE6'; pen.lineWidth = 2;
      for (let k = 0; k < 16; k += 1) { const [x, y] = [20 + hash(k) * (w - 70), h * (0.54 + 0.16 * hash(k * 3))]; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 12, y - 5, x + 26, y); pen.stroke(); }
      pen.fillStyle = '#E2BE7C'; pen.beginPath(); pen.moveTo(14, h * 0.7); pen.quadraticCurveTo(w * 0.5, h * 0.62, w - 14, h * 0.78); pen.lineTo(w - 14, h - 14); pen.lineTo(14, h - 14); pen.fill();
      // A pier with a dome on it, and three deck chairs.
      pen.fillStyle = '#7A4A38'; pen.fillRect(w * 0.52, h * 0.48, w * 0.44, 6);
      for (let k = 0; k < 9; k += 1) pen.fillRect(w * 0.53 + k * 19, h * 0.48, 4, 38);
      pen.fillStyle = '#F2E4C8'; pen.fillRect(w * 0.74, h * 0.38, 58, 26);
      pen.fillStyle = '#B8402E'; pen.beginPath(); pen.arc(w * 0.74 + 29, h * 0.38, 25, Math.PI, 0); pen.fill();
      ['#C8402E', '#2E6A8A', '#D8A030'].forEach((c, k) => { pen.fillStyle = c; pen.beginPath(); pen.moveTo(50 + k * 52, h * 0.76); pen.lineTo(72 + k * 52, h * 0.76); pen.lineTo(84 + k * 52, h * 0.88); pen.lineTo(62 + k * 52, h * 0.88); pen.fill(); });
      pen.fillStyle = '#B8301E'; pen.font = 'italic 700 34px Georgia, serif'; pen.textAlign = 'left'; pen.fillText('Wish you were then', 34, 58, w - 70);
    });
    const card = group(g, [-0.062, BASE + 0.05, -0.068], [-0.16, 0.1, 0.03]);
    put(card, block(0.081, 0.054, 0.0007, 0.0002), mat('#EFE4CC', { rough: 0.8 }), [0, 0.027, 0]);
    put(card, new THREE.PlaneGeometry(0.08, 0.053), mat('#FFFFFF', { map: view, rough: 0.5 }), [0, 0.027, 0.0006]);
    still.put(steel, wire([[-0.062, BASE - 0.002, -0.07], [-0.062, 0.05, -0.0715], [-0.062, BASE + 0.054, -0.069]], 0.0013));
    put(card, block(0.017, 0.009, 0.005, 0.0012), bakelite, [0, 0.0015, 0.0005]);

    // The bulb, on a bent stalk with sticking plaster round its joint.
    still.put(brass, lathe([[0.012, 0, 1], [0.012, 0.0015], [0.009, 0.0035], [0.0035, 0.0055], [0.0028, 0.01], [0, 0.01]], 36), [0.012, BASE, -0.058]);
    still.put(copper, wire([[0.012, BASE + 0.006, -0.058], [0.012, 0.055, -0.058], [0.0075, 0.075, -0.058], [0.011, 0.098, -0.055], [0.012, 0.105, -0.054]], 0.002, 36));
    const plaster = mat('#E2AC88', { rough: 0.85 });
    still.put(plaster, lathe([[0.0024, -0.007, 1], [0.0034, -0.0068], [0.0038, 0], [0.0033, 0.0068], [0.0024, 0.007, 1]], 24), [0.0084, 0.073, -0.058], [0, 0, 0.1]);
    still.put(plaster, block(0.009, 0.0075, 0.0009, 0.0004), [0.0105, 0.0735, -0.0546], [0.05, 0.1, 0.42]);
    still.put(brass, lathe([[0.0044, 0, 1], [0.0062, 0.0008], [0.0062, 0.004], [0.0056, 0.0045], [0.0062, 0.005], [0.0062, 0.0088], [0.0056, 0.0095], [0, 0.0095]], 36), [0.012, 0.103, -0.054]);
    const lamp = group(g, [0.012, 0.112, -0.054]);
    const hot = lit('#FFB050', 0.35);
    put(lamp, wire([[-0.003, 0.002, 0], [-0.0045, 0.013, 0], [-0.0026, 0.0165, 0], [-0.0012, 0.013, 0], [0, 0.0168, 0], [0.0012, 0.013, 0], [0.0026, 0.0165, 0], [0.0045, 0.013, 0], [0.003, 0.002, 0]], 0.00035, 48), hot);
    const bulb = put(lamp, lathe([[0.0055, 0], [0.006, 0.004], [0.0105, 0.011], [0.0128, 0.0185], [0.0105, 0.0265], [0.005, 0.0305], [0, 0.0313]], 40, 2), glass('#FFF0D8', { body: 0.06, edge: 0.7 }));
    bulb.renderOrder = 3;
    const glow = halo(lamp, '#FFB45A', 0.1, [0, 0.016, 0], 0.1);

    // The bakelite earpiece, hung in a fork at the left.
    still.put(brass, lathe([[0.009, 0, 1], [0.009, 0.0015], [0.004, 0.004], [0.0022, 0.007], [0.0022, 0.058], [0, 0.058]], 32), [-0.1, BASE, 0.022]);
    still.put(brass, new THREE.TorusGeometry(0.0082, 0.0014, 6, 20, Math.PI * 1.5).rotateX(Math.PI / 2), [-0.1, BASE + 0.0585, 0.0302], [0, 0.8, 0]);
    const ear = group(group(g, [-0.1, BASE + 0.0585, 0.0302], [0.5, 0.35, 0]), [0, -0.0325, 0]);
    const holes = canvasTex(128, 128, (pen, w) => { pen.fillStyle = '#2A1A12'; pen.fillRect(0, 0, w, w); for (let k = 0; k < 19; k += 1) { const ringed = k === 0 ? 0 : k < 7 ? 1 : 2; const a = ((k - 1) / (ringed === 1 ? 6 : 12)) * TAU; pen.fillStyle = '#7A5A40'; pen.beginPath(); pen.arc(w / 2 + Math.cos(a) * ringed * 21, w / 2 + Math.sin(a) * ringed * 21 + 1.6, 6.6, 0, TAU); pen.fill(); pen.fillStyle = '#050201'; pen.beginPath(); pen.arc(w / 2 + Math.cos(a) * ringed * 21, w / 2 + Math.sin(a) * ringed * 21, 6, 0, TAU); pen.fill(); } });
    put(ear, new THREE.CircleGeometry(0.0105, 36).rotateX(-Math.PI / 2), mat('#FFFFFF', { map: holes, rough: 0.35 }), [0, 0.0514, 0]);
    put(ear, lathe([[0, -0.004], [0.004, -0.0035], [0.0058, 0.001], [0.0062, 0.01], [0.007, 0.028], [0.0085, 0.036], [0.0145, 0.041], [0.0172, 0.0445], [0.0172, 0.0495], [0.0155, 0.0525], [0.0135, 0.0525, 1], [0.006, 0.0505], [0, 0.0505]], 48), bakelite);
    put(ear, new THREE.TorusGeometry(0.0169, 0.0007, 4, 36).rotateX(Math.PI / 2), brass, [0, 0.0447, 0]);

    // The bicycle bell, its lever and its little hammer.
    still.put(iron, new THREE.CylinderGeometry(0.004, 0.007, 0.009, 28), [-0.058, BASE + 0.0045, 0.028]);
    const bell = group(g, [-0.058, BASE + 0.008, 0.028]);
    put(bell, lathe([[0.0205, 0.0015, 1], [0.0212, 0.0008], [0.0216, 0.002], [0.0208, 0.0065], [0.0165, 0.0135], [0.0085, 0.0172], [0.0035, 0.0178, 1], [0.0034, 0.0195], [0, 0.0202]], 56), silver);
    const lever = group(g, [-0.036, BASE + 0.007, 0.034]);
    put(lever, block(0.019, 0.0022, 0.0055, 0.0009), steel, [0.004, 0, 0.001]);
    put(lever, new THREE.SphereGeometry(0.0034, 16, 10), steel, [0.0135, 0.0008, 0.001]);

    // The dial: a card under glass, its needle out of a school compass.
    const dialCard = canvasTex(384, 384, (pen, w) => {
      const c = w / 2;
      pen.fillStyle = '#F0E4C4'; pen.fillRect(0, 0, w, w);
      pen.strokeStyle = '#2A2018'; pen.fillStyle = '#2A2018';
      pen.lineWidth = 3; pen.beginPath(); pen.arc(c, c, c * 0.9, 0, TAU); pen.stroke(); pen.beginPath(); pen.arc(c, c, c * 0.76, 0, TAU); pen.stroke();
      for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; const r = k % 6 ? 0.82 : 0.77; pen.lineWidth = k % 6 ? 2 : 4; pen.beginPath(); pen.moveTo(c + Math.cos(a) * c * r, c + Math.sin(a) * c * r); pen.lineTo(c + Math.cos(a) * c * 0.9, c + Math.sin(a) * c * 0.9); pen.stroke(); }
      pen.textAlign = 'center'; pen.textBaseline = 'middle';
      ['STUFF', 'more stuff', 'egg', 'not stuff'].forEach((word, k) => { pen.save(); pen.translate(c, c); pen.rotate((k / 4) * TAU); pen.font = (k ? 'italic 25px' : '700 34px') + ' Georgia, serif'; pen.fillStyle = k ? '#3A2A1C' : '#A8281C'; pen.fillText(word, 0, -c * 0.6); pen.restore(); });
      pen.strokeStyle = 'rgba(120,70,20,0.35)'; pen.lineWidth = 7; pen.beginPath(); pen.arc(c * 1.35, c * 1.4, 46, 0.3, 5.2); pen.stroke();
    });
    const dial = [0.012, BASE, 0.026];
    still.put(brass, lathe([[0, 0], [0.0235, 0, 1], [0.0245, 0.001], [0.0245, 0.0075], [0.0238, 0.0092], [0.0224, 0.0092], [0.0215, 0.008, 1], [0.0215, 0.0052, 1], [0, 0.005]], 56), dial);
    put(g, new THREE.CircleGeometry(0.0215, 52).rotateX(-Math.PI / 2), mat('#E6DCC4', { map: dialCard, rough: 0.9, shine: 0.75 }), [dial[0], BASE + 0.0054, dial[2]]);
    const needle = group(g, [dial[0], BASE + 0.0068, dial[2]]);
    const half = (k) => cut(shape([[-0.0024, 0], [0, k * 0.0178], [0.0024, 0]].sort((a, b) => k * (a[0] - b[0]))), 0.0007, 0.0002, 4).rotateX(Math.PI / 2);
    put(needle, half(1), red);
    put(needle, half(-1), steel);
    put(needle, lathe([[0.0024, 0, 1], [0.0022, 0.0009], [0, 0.0015]], 20), brass);
    const pane = put(g, new THREE.CircleGeometry(0.0216, 48).rotateX(-Math.PI / 2), glass('#F4FAFC', { body: 0.0, edge: 0.3, shine: 0.12 }), [dial[0], BASE + 0.0087, dial[2]]);
    pane.renderOrder = 3;

    // The funnel on its turntable, with an arrow cut out of sheet brass, and the egg that stands in it.
    const POST = [0.07, BASE, -0.026];
    still.put(iron, lathe([[0.02, 0, 1], [0.02, 0.002], [0.0185, 0.003, 1], [0.006, 0.0032], [0.005, 0.006], [0, 0.006]], 44), POST);
    const mast = group(g, POST);
    const arm = crew(mast);
    arm.put(brass, gear(0.0165, 13, 0.0022).rotateX(-Math.PI / 2), [0, 0.0038, 0]);
    arm.put(steel, new THREE.CylinderGeometry(0.0026, 0.0032, 0.027, 24), [0, 0.0175, 0]);
    arm.put(red, cut(shape([[-0.0022, -0.03], [-0.0022, 0.026], [-0.0065, 0.026], [0, 0.043], [0.0065, 0.026], [0.0022, 0.026], [0.0022, -0.03], [0.006, -0.039], [0, -0.035], [-0.006, -0.039]].reverse()), 0.0014, 0.0004).rotateX(Math.PI / 2), [0, 0.0128, 0]);
    arm.put(brass, new THREE.TorusGeometry(0.0062, 0.0016, 6, 24).rotateX(Math.PI / 2), [0, 0.0325, 0.0005], [0.55, 0, 0]);
    arm.done();
    const funnel = group(mast, [0, 0.038, 0.004], [0.55, 0, 0]);
    put(funnel, lathe([[0.0032, -0.02, 1], [0.0044, -0.02, 1], [0.0066, 0, 1], [0.0345, 0.0295, 1], [0.0358, 0.0302], [0.0356, 0.0318], [0.0342, 0.0318], [0.0334, 0.0302, 1], [0.0056, 0.0012, 1], [0.0032, -0.02]], 56), brass);
    const egg = group(funnel, [0, 0.0212, 0]);
    const [WIDE, UP, DOWN, AT] = [0.018, 0.0275, 0.0195, 0.0105];
    const round = (y) => WIDE * Math.sqrt(Math.max(0, 1 - (y / (y > 0 ? UP : DOWN)) ** 2));
    const run = (from, to, n) => Array.from({ length: n + 1 }, (_, k) => { const y = mix(from, to, Math.sin((k / n) * Math.PI / 2)); return [round(y), y]; });
    const speckles = canvasTex(256, 128, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 160; k += 1) { pen.fillStyle = 'rgba(110,66,32,' + 0.35 * hash(k * 9) + ')'; pen.beginPath(); pen.arc(hash(k) * w, hash(k * 3) * h, 0.5 + 1.4 * hash(k * 5), 0, TAU); pen.fill(); } });
    const shell = mat(EGGS[0], { rough: 0.5, shine: 0.72, map: speckles, side: THREE.DoubleSide });
    const white = mat('#FFFDF4', { rough: 0.4 });
    put(egg, new THREE.LatheGeometry(run(AT, -DOWN, 9).reverse().map(([r, y]) => new THREE.Vector2(r, y)), 34), shell);
    const inside = group(egg, [0, AT, 0]);
    put(inside, lathe([[round(AT) * 0.965, -0.0012, 1], [round(AT) * 0.93, 0.0002], [0.0105, 0.0004], [0.0095, -0.0004, 1], [0, -0.0004]], 40), white);
    put(inside, new THREE.SphereGeometry(0.0098, 28, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.34, 1), mat('#F2A01C', { rough: 0.2, glow: '#7A3800', power: 0.4 }), [0, -0.0006, 0]);
    const cap = group(egg, [0, AT, 0]);
    put(cap, new THREE.LatheGeometry(run(AT, UP, 8).map(([r, y]) => new THREE.Vector2(r, y - AT)), 34), shell);
    put(cap, new THREE.CircleGeometry(round(AT) * 0.97, 36).rotateX(Math.PI / 2), white, [0, 0.0006, 0]);

    // The printer at the right: a drum of paper between two cheeks, and the crank that turns it all.
    const DRUM = [0.087, BASE + 0.0145, 0.053];
    for (const z of [-1, 1]) still.put(brass, cut(roundRect(0.027, 0.028, 0.006), 0.0016, 0, 4), [DRUM[0], BASE + 0.0138, DRUM[2] + z * 0.0125 - 0.0008]);
    const drum = group(g, DRUM);
    const wound = crew(drum);
    wound.put(stuffs.paper(), new THREE.CylinderGeometry(0.0095, 0.0095, 0.0205, 40).rotateX(Math.PI / 2));
    wound.put(bakelite, new THREE.CylinderGeometry(0.0035, 0.0035, 0.0285, 24).rotateX(Math.PI / 2));
    for (let k = 0; k < 3; k += 1) wound.put(brass, new THREE.CylinderGeometry(0.0009, 0.0009, 0.029, 10).rotateX(Math.PI / 2), [Math.cos(k * 2.1) * 0.0062, Math.sin(k * 2.1) * 0.0062, 0]);
    wound.done();
    const AXLE = [0.1165, BASE + 0.017, 0.012];
    still.put(iron, block(0.015, 0.027, 0.022, 0.002), [0.1075, BASE + 0.0132, 0.012]);
    const crank = group(g, AXLE);
    const handle = crew(crank);
    handle.put(steel, new THREE.CylinderGeometry(0.0024, 0.0024, 0.009, 20).rotateZ(Math.PI / 2), [0.002, 0, 0]);
    handle.put(steel, block(0.0026, 0.031, 0.0062, 0.0011), [0.0065, 0.0125, 0]);
    handle.put(brass, new THREE.CylinderGeometry(0.0036, 0.0036, 0.0014, 20).rotateZ(Math.PI / 2), [0.0083, 0, 0]);
    handle.put(stuffs.walnut(), lathe([[0, 0], [0.0032, 0, 1], [0.0046, 0.003], [0.005, 0.009], [0.0038, 0.0155], [0.002, 0.0175], [0, 0.018]], 28).rotateZ(-Math.PI / 2), [0.0078, 0.0246, 0]);
    handle.done();

    // Wires: a coil from the bulb to the recorder, one to the ear, one to the funnel's foot.
    still.put(red, coil([0.022, BASE + 0.006, -0.056], [0.054, BASE + 0.006, -0.044], 0.0036, 8));
    still.put(copper, coil([0.036, BASE + 0.0045, 0.011], [0.1, BASE + 0.0045, 0.014], 0.003, 13, 0.0006));
    still.put(mat('#7A5A34', { rough: 0.9 }), wire([[-0.1, BASE + 0.024, 0.031], [-0.1, BASE + 0.003, 0.043], [-0.083, BASE + 0.001, 0.046], [-0.08, BASE + 0.001, 0.02], [-0.09, BASE + 0.001, 0.0], [-0.1, BASE + 0.004, -0.02]], 0.0012, 36));
    still.done();

    // The strip: it comes off the drum to the left along the front of the board, its words first, its
    // end curling up.
    const N = 44;
    const words = canvasTex(1408, 150, () => {});
    let [printed, full] = [null, LONG];          // what is on it, and how long that makes it
    const print = (first, second) => {
      if (printed === first + second) return false;
      printed = first + second;
      const pen = words.image?.getContext?.('2d');
      if (!pen) return true;
      const [w, h] = [1408, 150];
      pen.fillStyle = '#F4EBD2'; pen.fillRect(0, 0, w, h);
      pen.fillStyle = 'rgba(70,110,120,0.35)';
      for (let k = 0; k < 60; k += 1) { pen.beginPath(); pen.arc(12 + k * 24, 9, 3.4, 0, TAU); pen.arc(12 + k * 24, h - 9, 3.4, 0, TAU); pen.fill(); }
      pen.textBaseline = 'middle'; pen.textAlign = 'left';
      const type = (text, y, size, ink) => {
        pen.font = '700 ' + size + 'px "Courier New", Courier, monospace';
        const step = Math.min(size * 0.61, 1080 / Math.max(1, text.length));
        full = Math.max(full, ((378 + text.length * step) / w) * LONG);
        [...text].forEach((c, k) => { pen.fillStyle = ink; pen.globalAlpha = 0.78 + 0.22 * hash(k * 3 + y); pen.fillText(c, 325 + k * step, y + (hash(k + y) - 0.5) * 3.4); });
        pen.globalAlpha = 1;
      };
      full = 0.1;
      type(first, 47, 62, '#8E1408');
      type(second, 104, 62, '#1A120C');
      full = Math.min(LONG, full);
      words.needsUpdate = true;
      return true;
    };
    const ribbon = new THREE.PlaneGeometry(0.01, 0.01, N, 1).translate(0, 0.02, 0);
    const strip = put(g, ribbon, mat('#FFFFFF', { map: words, rough: 0.8, side: THREE.DoubleSide }));
    strip.frustumCulled = false;
    strip.visible = false;
    const TILT = 0.95;                              // how far its face is turned up to the eye
    const lay = (long, t) => {
      strip.visible = long > 0.003;
      if (!strip.visible) return;
      const at = ribbon.attributes.position;
      const uv = ribbon.attributes.uv;
      let [x, lift, a] = [DRUM[0] - 0.009, 0, 0];
      const step = long / N;
      for (let k = 0; k <= N; k += 1) {
        const left = long - k * step;               // from here to the free end
        a = left < 0.034 ? (1 - left / 0.034) ** 1.25 * 5.4 : 0.05 * Math.sin(k * 0.12 + t * 0.6);
        for (const s of [0, 1]) {
          const across = (0.5 - s) * PAPER;
          const y = BASE + 0.0068 + lift * Math.sin(TILT) + across * Math.cos(TILT);
          at.setXYZ(k + s * (N + 1), x, y, DRUM[2] + 0.0105 + lift * Math.cos(TILT) - across * Math.sin(TILT));
          uv.setXY(k + s * (N + 1), left / LONG, 1 - s);
        }
        x -= Math.cos(a) * step;
        lift += Math.sin(a) * step;
      }
      at.needsUpdate = uv.needsUpdate = true;
      ribbon.computeVertexNormals();
    };

    // Steam.
    const PUFFS = 26;
    const steam = motes(funnel, PUFFS, '#F4F0EA', { additive: false });
    const state = { count: 0, run: 0, wantRun: 0, wild: 0, light: 0.12, wantLight: 0.12, point: false, until: 0, long: 0, wantLong: 0, ding: 0, steam: -1, heat: 0, turn: 0, asked: 0, done: false };
    const yaw = spring(0.5, 9, 0.42);
    const compass = spring(-0.7, 13, 0.24);
    const jolt = spring(0, 26, 0.16);
    const tap = spring(0, 30, 0.25);
    const near = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
    const ask = (ctx) => (ctx?.nearest ? ctx.nearest() : { dir: { x: 0.6, y: 0, z: -0.8 }, far: 6, room: 'the library', words: 'on the hearth' });
    const ding = (level = 0.05) => { sounds.struck(2093, { len: 0.9, level }); sounds.struck(2110, { at: 0.045, len: 0.6, level: level * 0.6 }); sounds.click(0, 0.02, 2400); tap.push(9); jolt.push(0.5); };
    const aim = (ctx) => {
      const found = ask(ctx);
      if (!found) {
        if (print('nothing left. well done.', 'have an egg')) { state.long = 0; if (!state.done) sounds.tune([0, 4, 7, 12, null, 7, 12], 0.15, 1046, { at: 0.2, level: 0.05, of: 'bell', len: 0.9 }); state.done = true; }
        state.far = null;
        yaw.to = near(yaw.value, ctx?.eye ? Math.atan2(ctx.eye.x - POST[0], ctx.eye.z - POST[2]) : 0);
      } else {
        state.done = false;
        if (print(String(found.room ?? 'somewhere'), String(found.words ?? 'about here'))) state.long = 0;
        state.far = found.far ?? 5;
        yaw.to = near(yaw.value, Math.atan2(found.dir.x, found.dir.z));
      }
      compass.to = near(compass.value, yaw.to);
    };
    lay(0, 0);

    return {
      group: g,
      line: () => ['It finds things. It also does eggs', 'Warming up. Click again and it will point', 'It is pointing. It is also rather hot'][state.count % 3],
      click(part, ctx) {
        if (play.busy) return;
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) {
          // A new egg comes up through the funnel, if the last one was eaten.
          if (state.count > 1) {
            play.go(0.35, (p) => { egg.scale.setScalar(Math.max(0.001, 1 - ease(p))); });
            play.at(0.36, () => { cap.position.set(0, AT, 0); cap.rotation.set(0, 0, 0); shell.color.set(EGGS[Math.floor(state.count / 3) % EGGS.length]); });
            play.go(0.45, (p) => { egg.scale.setScalar(Math.max(0.001, out(p))); egg.position.y = 0.0212 + 0.016 * bump(p); }, 0.4);
            sounds.tone(420, { at: 0.42, to: 760, len: 0.09, level: 0.04, wave: 'triangle' });
            sounds.struck(900, { at: 0.86, of: 'wood', level: 0.05 });
          }
          state.point = false; state.wantLong = 0;
          play.go(2.6, (p) => { state.turn = -0.35 * bump(clamp(p / 0.12)) + ease(clamp((p - 0.06) / 0.94)) * TAU * 4; });
          sounds.ratchet(30, 0.12, { at: 0.15, level: 0.03, more: 0.96 });
          play.at(0.5, () => { state.wantRun = 1; sounds.tone(70, { to: 128, len: 2.4, level: 0.035, wave: 'triangle', attack: 0.5 }); });
          [0.7, 0.86, 1.14, 1.3, 1.52].forEach((s, k) => play.at(s, () => { state.wantLight = k % 2 ? 0.1 : 1; sounds.click(0, 0.03, 5200); }));
          play.at(0.8, () => { state.wild = 1; });
        }
        if (n === 1) {
          state.wild = 0; state.wantRun = 0; state.wantLight = 0.45;
          sounds.click(0, 0.06, 1500);
          compass.to = compass.value; yaw.to = yaw.value;
          play.at(0.55, () => {
            aim(ctx);
            state.point = true; state.wantLight = 1;
            state.until = 21; state.ding = 0.75; state.asked = 0;
            sounds.ratchet(9, 0.05, { level: 0.03, f: 1700, more: 1.14 });
          });
          play.at(1.25, () => { state.wantLong = full; sounds.ratchet(26, 0.055, { level: 0.028, f: 3400 }); });
          play.go(0.1, () => {}, 2.6);
        }
        if (n === 2) {
          state.wantRun = 1.6; state.wantLight = 1.5; state.ding = 99;
          play.go(1.5, (p) => { state.heat = p; });
          sounds.tone(180, { to: 620, len: 1.5, level: 0.035, wave: 'triangle', attack: 0.4, vib: [17, 12] });
          sounds.air(700, { to: 3200, len: 1.6, level: 0.04, attack: 0.9, q: 0.8 });
          // The hop: a crouch, up out of the funnel, over once, and home.
          play.go(0.95, (p) => { const u = clamp((p - 0.08) / 0.92); egg.position.y = 0.0212 - 0.0015 * bump(clamp(p / 0.1)) + 0.052 * bump(u); egg.rotation.x = ease(u) * TAU; if (p === 1) { egg.rotation.x = 0; jolt.push(1.6); sounds.struck(700, { of: 'wood', level: 0.09 }); } }, 1.5);
          // Served to whoever is looking.
          play.at(1.35, () => { state.point = false; yaw.to = near(yaw.value, ctx?.eye ? Math.atan2(ctx.eye.x - POST[0], ctx.eye.z - POST[2]) : 0); });
          play.at(1.5, () => { state.steam = 0; state.heat = 0; ding(0.07); sounds.air(2600, { to: 900, len: 0.7, level: 0.09, q: 0.6 }); sounds.tone(300, { to: 900, len: 0.12, level: 0.04 }); });
          play.at(2.75, () => { sounds.click(0, 0.08, 4200); sounds.struck(3100, { of: 'glass', len: 0.4, level: 0.04 }); });
          // The top comes off, turns over in the air and leans on the funnel's rim.
          play.go(0.75, (p) => { const u = ease(p); cap.position.set(0.0275 * u, AT + 0.034 * bump(p) - 0.0035 * u, 0.006 * u); cap.rotation.z = -mix(0, 1.05, u) - 0.25 * bump(p); if (p === 1) sounds.struck(1300, { of: 'wood', level: 0.05 }); }, 2.78);
          play.at(3.3, () => { state.wantRun = 0; state.wantLight = 0.12; state.point = false; state.wantLong = 0; sounds.tune([0, 7], 0.13, 1568, { of: 'bell', level: 0.035, len: 0.7 }); });
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const h = Math.min(dt, 0.1);
        state.run += (state.wantRun - state.run) * (1 - Math.exp(-h * 3.2));
        reels[0].rotation.y += h * state.run * 5.2;
        reels[1].rotation.y += h * state.run * 6.8;
        crank.rotation.x = state.turn;
        // Looking everywhere at once: the needle goes round and round, the funnel here and there.
        if (state.wild) {
          compass.to = compass.value + Math.sin(t * 2.3) * 3.4 + Math.sin(t * 5.1) * 2;
          yaw.to = Math.sin(t * 1.9) * 1.5 + Math.sin(t * 3.7) * 0.6;
        } else if (state.point) {
          state.until -= dt;
          state.asked += dt;
          if (state.asked > 0.6) { state.asked = 0; aim(ctx); if (state.wantLong) state.wantLong = full; }
          state.ding -= dt;
          if (state.ding <= 0 && state.far !== null) { ding(state.until > 14 ? 0.05 : 0.022); state.ding = clamp(0.28 + state.far * 0.11, 0.3, 2.2); }
          if (state.until <= 0) { state.point = false; state.wantLong = 0; state.wantLight = 0.45; }
        }
        mast.rotation.y = yaw.tick(h);
        needle.rotation.y = compass.tick(h) + 0.02 * Math.sin(t * 3.1) + (ctx?.buzz ?? 0) * 0.4 * Math.sin(t * 31);
        // The paper comes out in little jerks, a letter at a time, and is wound in again.
        const go = state.wantLong - state.long;
        if (Math.abs(go) > 1e-5) { const by = Math.sign(go) * Math.min(Math.abs(go), h * (go > 0 ? 0.125 : 0.3)); state.long += by; drum.rotation.z += by / 0.0095; }
        lay(state.wantLong > 0 ? Math.floor(state.long / 0.0016) * 0.0016 : state.long, t);
        const shiver = state.heat * Math.sin(t * 61) * 0.0011 + state.run * Math.sin(t * 47) * 0.00016;
        funnel.position.x = shiver;
        funnel.rotation.x = 0.55 + jolt.tick(h) * 0.05;
        ear.rotation.z = jolt.value * 0.06 + state.run * 0.012 * Math.sin(t * 39);
        lamp.rotation.z = jolt.value * 0.05;
        const hit = tap.tick(h);
        lever.rotation.y = hit * 0.9;
        bell.rotation.z = hit * 0.05;
        state.light += (state.wantLight - state.light) * (1 - Math.exp(-h * 16));
        const k = state.light * (0.95 + 0.05 * Math.sin(t * 23) * Math.sin(t * 7));
        hot.color.set('#FFB050').multiplyScalar(0.35 + 1.6 * k);
        glow.material.opacity = 0.75 * Math.min(1.3, k);
        glow.scale.setScalar(0.07 + 0.05 * k);
        // Steam: one good puff, and a wisp off the boiled egg after it.
        if (state.steam >= 0) {
          state.steam += h;
          for (let j = 0; j < PUFFS; j += 1) {
            const age = (state.steam - (j < 16 ? j * 0.02 : 0.5 + (j - 16) * 0.22)) / (1.1 + 0.8 * hash(j));
            const on = age > 0 && age < 1;
            const a = hash(j * 3) * TAU + age;
            const wide = 0.008 + 0.026 * out(clamp(age)) * hash(j * 7);
            steam.set(j, Math.cos(a) * wide, 0.03 + 0.075 * out(clamp(age)), Math.sin(a) * wide - 0.03 * age, 0.016 + 0.03 * clamp(age), on ? 0.42 * bump(age ** 0.6) : 0);
          }
          steam.done();
          if (state.steam > 5) state.steam = -1;
        }
      },
    };
  },
};
