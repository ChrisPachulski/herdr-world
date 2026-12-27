// A box that could end everything, and would rather not. Sixteen centimetres of dark carved wood set with
// brass clockwork, circles in circles, a red light beating in the seams of its lid. The first click and its
// sides turn, the lid parts in four and brass petals open on more clockwork than the box has room for; the
// second and a stem climbs out with a red jewel on it that opens like a rose, a heart beating in the middle;
// the third and the button goes down, half way: everything stops, and in the quiet two warm eyes open in the
// dark of it and look at whoever pressed. The fourth and it shakes its head, shuts petal by petal, and hands
// up a flower of wood shavings instead, which lies on its lid until it is opened again.
import { THREE, mat, metals, worn, reliefOf, lathe, cut, shape, circle, sheet, bar, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, cloud, scratch, ring, crew, lit, hash, mix, ease, back, bump, bounce, clamp, TAU, LOW } from './craft.js';

const W = 0.072;                                    // half its width, at the panels
const TOP = 0.146;                                  // where the lid is hinged
const FLAT = [-Math.PI / 2, 0, 0];

// A petal or a leaf of metal: from its root at the origin up y, cupped across and bowed along toward +z.
function leaf(long, wide, bow, cup, cols = 6, rows = 8, point = 0.8) {
  return sheet(cols, rows, (u, v) => {
    const x = u * 2 - 1;
    const half = wide * (0.34 + 0.66 * Math.sin(Math.PI * Math.min(1, v * 0.62 + 0.12))) * Math.sqrt(Math.max(0, 1 - v ** (2 + point * 2)));
    return [x * half, v * long, bow * Math.sin(v * Math.PI * 0.62) * v + cup * x * x * (1 - v * 0.5)];
  }, (u, v) => [u, v]);
}
// One curl off a plane: a ribbon that runs out, lifts and rolls in on itself.
function curl(long, wide, roll) {
  const path = [];
  let [x, y, a] = [0.001, 0, 0.75];
  const n = 10;
  for (let k = 0; k <= n; k += 1) { path.push([x, y, a]); const s = long / n; x += Math.cos(a) * s; y += Math.sin(a) * s; a -= (0.02 + roll * (k / n) ** 2.2); }
  return sheet(2, n, (u, v) => { const [r, h] = path[Math.round(v * n)]; const w = wide * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.75))); return [(u - 0.5) * w, h + 0.0007 * Math.cos(u * TAU), r]; }, (u, v) => [u, v * 2]);
}

// A hoop let into a face: a ring of metal that shows its round upper side only, lying in the xy plane.
const hoop = (r, t, sides = 40, from = 0, sweep = TAU) => new THREE.LatheGeometry([[r + t, 0], [r, t], [r - t, 0]].map(([x, y]) => new THREE.Vector2(x, y)), sides, from, sweep).rotateX(Math.PI / 2);
const stud = (r, sides = 12) => new THREE.SphereGeometry(r, sides, 2, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
// A wheel of a clock, stamped from sheet: teeth, spokes, a hole at its middle.
function cog(r, teeth, thick, spokes, hub, fine = 4, both = false) {
  const points = [];
  for (let k = 0; k < teeth; k += 1) for (const [t, d] of [[0, 0.88], [0.18, 1], [0.44, 1], [0.62, 0.88]]) { const a = ((k + t) / teeth) * TAU; points.push([Math.cos(a) * r * d, Math.sin(a) * r * d]); }
  const holes = [];
  for (let k = 0; k < spokes; k += 1) { const [a, b] = [((k + 0.1) / spokes) * TAU, ((k + 0.9) / spokes) * TAU]; const p = new THREE.Path(); p.absarc(0, 0, r * 0.75, a, b, false); p.absarc(0, 0, r * hub, b - 0.12, a + 0.12, true); p.closePath(); holes.push(p); }
  const g = new THREE.ExtrudeGeometry(shape(points, holes), { depth: thick, bevelEnabled: false, curveSegments: fine });
  if (both) return g;
  // Its back is never seen: left off.
  const keep = [];
  const n = g.attributes.normal;
  for (let k = 0; k < n.count; k += 3) if (n.getZ(k) > -0.9) keep.push(k, k + 1, k + 2);
  g.setIndex(keep);
  return g;
}
// Every mesh of a group made over as many of itself, each to be placed by hand.
function many(from, parent, n) {
  return [...from.children].map((m) => { const i = new THREE.InstancedMesh(m.geometry, m.material, n); i.frustumCulled = false; i.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.2); parent.add(i); return i; });
}

export default {
  id: 'moment',
  line: 'It could end everything. It would rather not',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const [brass, old, copper, steel] = [metals.brass(), metals.oldBrass(), metals.copper(), metals.steel()];
    // Deep compass cuts run off the edges of the wooden rails.
    const engrave = (pen, ink, width) => {
      pen.strokeStyle = ink;
      pen.lineWidth = width;
      for (const [x, y, r] of [[17, 70, 35], [100, 20, 16], [149, -17, 51], [300, 72, 72], [354, 24, 10], [461, 66, 43]]) {
        for (const k of [1, 0.84, 0.59]) ring(pen, x, y, r * k);
        ring(pen, x - r * 0.52, y + r * 0.2, r * 0.19);
      }
      pen.beginPath(); pen.moveTo(192, 0); pen.lineTo(284, 64); pen.stroke();
    };
    const timber = canvasTex(512, 64, (pen, w, h) => {
      pen.fillStyle = '#925C42';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 24, 'rgba(58,17,6,', 0.36, 3);
      for (let k = 0; k < 100; k += 1) {
        pen.fillStyle = k % 3 ? 'rgba(77,27,14,0.18)' : 'rgba(255,202,124,0.2)';
        pen.fillRect(hash(k) * w - w / 2, hash(3 * k) * h, w * hash(5 * k), 0.8);
      }
      pen.save(); pen.translate(0, 1.6); engrave(pen, '#A67150', 3); pen.restore();
      engrave(pen, '#35190F', 3);
      for (let k = 0; k < 28; k += 1) scratch(pen, w, h, k, 'rgba(245,195,137,0.25)');
    });
    const relief = reliefOf(512, 64, (pen, w, h) => {
      pen.fillStyle = '#CCCCCC';
      pen.fillRect(0, 0, w, h);
      engrave(pen, '#171717', 3);
    }, 1.15);
    const wood = mat('#FFFFFF', { map: timber, relief, rough: 0.52, shine: 0.58 });
    const night = mat('#0C0907', { rough: 0.8, shine: 0.3 });
    const iron = worn('#434340', 0.55, 0.72, 2);
    const trim = worn('#B8BABC', 0.4, 0.82, 1.6);
    const plate = worn('#D3B178', 0.43, 0.87, 1.6);
    const underPlate = worn('#907247', 0.51, 0.78, 1.9);
    const recess = worn('#767872', 0.46, 0.79, 2.1);
    const backing = worn('#34302B', 0.57, 0.77, 2.7);
    trim.envMapIntensity = 0.68;
    plate.envMapIntensity = 0.85;
    recess.envMapIntensity = 0.72;
    const pin = worn('#5C3E34', 0.36, 0.74, 1.8);
    const glow = lit('#FF2A18', 0.6);
    shade(g, 0.092, 0.092, 0.8);
    const box = group(g);
    const still = crew(box);
    const h = 0.061;                                 // inner edge of the rail, and hinge line
    still.put(wood, new THREE.BoxGeometry(0.158, 0.015, 0.158), [0, 0.011, 0]);
    still.put(night, new THREE.BoxGeometry(0.135, 0.008, 0.135), [0, 0.111, 0]);
    const dials = [];
    // The counter-rotating works are glimpsed through the square fretwork on all four sides.
    const fret = [
      '11111111111111111',
      '10001000100010001',
      '10111010111010111',
      '10100010001010001',
      '10101111101011101',
      '10001000101000101',
      '11101010111110101',
      '10101010000010101',
      '10111011101110111',
      '10000010101000101',
      '10111110101011101',
      '10100000101010001',
      '11101110111010111',
      '10001010000010001',
      '11111111111111111',
    ];
    for (let k = 0; k < 4; k += 1) {
      const a = (k * Math.PI) / 2;
      const at = (x, y, z) => [Math.sin(a) * z + Math.cos(a) * x, y, Math.cos(a) * z - Math.sin(a) * x];
      const turn = [0, a, 0];
      const rail = new THREE.BoxGeometry(0.122, 0.019, 0.018);
      const uv = rail.attributes.uv;
      for (let j = 0; j < uv.count; j += 1) {
        const u = k % 2 ? 1 - uv.getX(j) : uv.getX(j);
        uv.setXY(j, u * (1 - k * 0.05) + k * 0.03, k > 1 ? 1 - uv.getY(j) : uv.getY(j));
      }
      still.put(wood, rail, at(0, 0.145, 0.07), turn);
      still.put(night, new THREE.BoxGeometry(0.125, 0.12, 0.004), at(0, 0.077, 0.058), turn);
      still.put(iron, new THREE.BoxGeometry(0.016, 0.12, 0.016), at(0.07, 0.077, 0.07), turn);
      for (let row = 0; row < fret.length; row += 1) {
        for (const run of fret[row].matchAll(/1+/g)) {
          const length = run[0].length;
          const x = (run.index + length / 2 - 8.5) * 0.0075;
          const y = 0.077 + (7 - row) * 0.008;
          still.put(iron, new THREE.BoxGeometry(length * 0.0075, 0.008, 0.006), at(x, y, 0.073), turn);
        }
      }
      const side = group(box, at(0, 0.077, W), turn);
      const outer = put(side, cog(0.052, 24, 0.003, 6, 0.55, 1), metals.pewter(), [0, 0, -0.009]);
      const inner = put(side, cog(0.027, 15, 0.002, 4, 0.35, 1), steel, [0, 0, -0.005]);
      put(side, new THREE.CircleGeometry(0.006, 12), glow, [0, 0, -0.0025]);
      dials.push({ outer, inner, side, out: [Math.sin(a), Math.cos(a)] });

      // A folded steel shoe over each corner, riveted on all three faces.
      for (const y of [0.012, 0.145]) {
        const top = y > 0.1;
        still.put(trim, new THREE.BoxGeometry(0.02, 0.02, 0.02), at(0.07, y, 0.07), turn);
        still.put(trim, new THREE.BoxGeometry(0.021, 0.002, 0.021), at(0.07, y + (top ? 0.01 : -0.01), 0.07), turn);
        for (const x of [-0.07, 0.07]) still.put(steel, stud(0.0053), at(x, y, 0.08), turn);
        if (top) still.put(steel, stud(0.0058, 16), at(0.07, 0.156, 0.07), FLAT);
      }
    }

    // A pierced wheel split diagonally into four hinged quadrants. The steel gears,
    // arms and cut brass above them travel together as each quarter folds away.
    const pattern = new THREE.Group();
    const c = crew(pattern);
    const strip = (material, r, width, y, start = -0.78, end = 0.78) => {
      const s = new THREE.Shape();
      s.absarc(0, 0, r, -Math.PI / 2 + start, -Math.PI / 2 + end);
      s.absarc(0, 0, r - width, -Math.PI / 2 + end, -Math.PI / 2 + start, true);
      const band = cut(s, 0.002, 0, 6);
      const { uv, position } = band.attributes;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 8 * position.getX(i), 8 * position.getY(i));
      c.put(material, band, [0, y, -h], FLAT);
    };
    const arm = (material, start, end, width, angle, y) => {
      const mid = (start + end) / 2;
      c.put(material, new THREE.BoxGeometry(width, 0.002, end - start), [mid * Math.sin(angle), y, mid * Math.cos(angle) - h], [0, angle, 0]);
    };
    strip(backing, 0.059, 0.052, -0.017);
    strip(recess, 0.035, 0.007, -0.012);
    for (const x of [-0.015, 0.015]) {
      c.put(recess, cog(0.0105, 10, 0.0025, 3, 0.32, 1, true), [x, -0.009, -0.033], FLAT);
      c.put(pin, stud(0.003), [x, -0.0065, -0.033], FLAT);
    }
    strip(recess, 0.057, 0.005, -0.013);
    for (const x of [-0.027, 0.027]) {
      c.put(recess, cog(0.014, 13, 0.003, 4, 0.34, 1, true), [x, -0.012, -0.012], FLAT);
      c.put(trim, hoop(0.005, 0.0013, 12), [x, -0.009, -0.012], FLAT);
      c.put(pin, stud(0.003), [x, -0.008, -0.012], FLAT);
      c.put(plate, new THREE.BoxGeometry(0.006, 0.012, 0.005), [x * 1.32, 0, -0.0025]);
      arm(underPlate, 0.034, 0.071, 0.0032, Math.sign(x) * 0.55, -0.002);
    }
    strip(underPlate, 0.058, 0.0045, -0.004, -0.75, 0.63);
    strip(plate, 0.049, 0.005, -0.001, -0.78, 0.34);
    strip(plate, 0.041, 0.0045, 0.002);
    strip(plate, 0.026, 0.003, 0.001, -0.67, 0.44);
    strip(plate, 0.018, 0.003, 0.001, -0.54, 0.78);
    strip(plate, 0.009, 0.0088, 0.002);
    arm(plate, 0.006, 0.024, 0.0055, 0, 0.0035);
    arm(plate, 0.03, 0.048, 0.0055, 0, 0.0035);
    arm(plate, 0.006, 0.054, 0.0032, -0.75, 0.0033);
    arm(plate, 0.014, 0.027, 0.0025, 0.56, 0.0033);
    for (const [r, radius, hole] of [[0.047, 0.007, 0.003], [0.027, 0.0056, 0.0023]]) {
      const boss = new THREE.Shape();
      boss.absarc(0, 0, radius, 0, TAU);
      boss.holes.push(circle(hole));
      c.put(plate, cut(boss, 0.002, 0, 9), [0, 0.003, r - h], FLAT);
      if (r > 0.04) c.put(pin, stud(0.0032), [0, 0.005, r - h], FLAT);
      else c.put(backing, new THREE.CircleGeometry(hole, 16), [0, 0.0025, r - h], FLAT);
    }
    c.put(pin, new THREE.SphereGeometry(0.0032, 5, 3, Math.PI / 4, Math.PI / 2, 0, Math.PI / 2), [0, 0.004, -h]);
    c.done();
    const lid = many(pattern, box, 4);
    still.done();
    const seam = halo(box, '#FF3018', 0.05, [0, TOP + 0.011, 0], 0);

    // Inside: eight brass petals, and a tower of wheels that climbs out farther than the box is deep.
    const works = group(box);
    const leaves = new THREE.InstancedMesh(leaf(0.044, 0.02, 0.012, 0.005, 4, 7), mat('#D9A24C', { rough: 0.24, metal: 0.95, side: THREE.DoubleSide, shine: 1.2 }), 8);
    leaves.frustumCulled = false;
    leaves.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.12);
    works.add(leaves);
    const storeys = [];
    const storey = (y, build) => { const s = group(works); build(s); storeys.push({ s, y }); return s; };
    const wheels = [];
    const wheel = (parent, r, teeth, m, at, speed, flat = true, spokes = 5) => { const p = group(parent, at, flat ? FLAT : [0, at[3] ?? 0, 0]); const w = put(p, cog(r, teeth, 0.0024, spokes, 0.3, r > 0.02 ? 2 : 1, !flat), m); wheels.push({ w, speed }); };
    storey(0.137, (s) => { wheel(s, 0.05, 36, brass, [0, 0, 0], 0.35, true, 7); for (let k = 0; k < 4; k += 1) { const a = k * Math.PI / 2 + 0.5; wheel(s, 0.0145, 11, k % 2 ? steel : copper, [Math.sin(a) * 0.034, 0.005, Math.cos(a) * 0.034], k % 2 ? -1.3 : 1.7, true, 3); } });
    storey(0.158, (s) => {
      wheel(s, 0.034, 28, old, [0, 0, 0], -0.6, true, 6);
      const c = crew(s);
      for (let k = 0; k < 4; k += 1) { const a = k * Math.PI / 2 + 0.1; c.put(brass, new THREE.CylinderGeometry(0.0012, 0.0016, 0.024, 7), [Math.sin(a) * 0.021, -0.01, Math.cos(a) * 0.021]); }
      c.put(brass, hoop(0.0365, 0.0014, 28), [0, 0.0012, 0], FLAT);
      c.done();
      for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU + 0.35; wheel(s, 0.0125, 10, k ? brass : steel, [Math.sin(a) * 0.0225, 0.0125, Math.cos(a) * 0.0225, a], 1.9, false, 3); }
    });
    storey(0.181, (s) => { wheel(s, 0.0205, 18, brass, [0, 0, 0], 1.1); const c = crew(s); c.put(old, lathe([[0.006, -0.026, 1], [0.0045, -0.018], [0.0045, -0.002], [0.0085, 0.003], [0.0062, 0.007], [0.004, 0.0085, 1]], 14, 2), [0, 0, 0]); c.done(); });

    // The stem, and the button on it: a red jewel cut as a rose, its face along +z.
    const stem = group(works);
    const s1 = crew(stem);
    s1.put(old, new THREE.CylinderGeometry(0.0021, 0.0026, 0.07, 10), [0, -0.035, 0]);
    s1.put(brass, bar(Array.from({ length: 25 }, (_, k) => [Math.sin(k * 0.8) * 0.0029, -0.068 + k * 0.0027, Math.cos(k * 0.8) * 0.0029]), 0.0006, 26, 3));
    for (const [a, y] of [[0.6, -0.022], [3.4, -0.036]]) s1.put(brass, leaf(0.021, 0.0062, 0.006, 0.002, 4, 6), [0, y, 0], [0.95, a, 0]);
    s1.done();
    const head = group(stem, [0, 0.003, 0]);
    head.rotation.order = 'YXZ';
    const jewel = new THREE.MeshStandardMaterial({ color: '#8A000C', roughness: 0.16, metalness: 0, side: THREE.DoubleSide, flatShading: true, emissive: '#7A0008', emissiveIntensity: 0.5 });
    if (!LOW) { jewel.envMap = brass.envMap; jewel.envMapIntensity = 0.65; }
    const petals = [];
    [[6, 0.029, 0.0155, 0.0062, 1.12, 0], [6, 0.0235, 0.0125, 0.0055, 0.78, 0.5], [5, 0.0175, 0.0095, 0.0048, 0.42, 0.2]].forEach(([n, long, wide, bow, open, off], row) => { for (let k = 0; k < n; k += 1) petals.push({ long, wide, bow, open, row, a: ((k + off) / n) * TAU, root: 0.0064 - row * 0.0012 }); });
    const rose = new THREE.InstancedMesh(leaf(1, 0.52, -0.3, 0.16, 4, 5, 0.6).scale(0.03, 0.03, 0.03), jewel, petals.length);
    rose.frustumCulled = false;
    rose.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.04);
    head.add(rose);
    const cup = crew(head);
    cup.put(brass, lathe([[0, -0.006], [0.0035, -0.0055], [0.0075, -0.002], [0.0092, 0.0016, 1], [0.008, 0.002]], 16, 1).rotateX(Math.PI / 2));
    cup.put(mat('#120203', { rough: 0.6, shine: 0.25 }), new THREE.SphereGeometry(0.0086, 14, 4, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55), [0, 0, 0.0035]);
    cup.done();
    const heartInk = lit('#FF2A1C', 1);
    const heart = put(head, new THREE.IcosahedronGeometry(0.0074, 1), heartInk, [0, 0, 0.0058]);
    const beat = halo(head, '#FF2414', 0.075, [0, 0, 0.014], 0);
    const gold = lit('#FF9E38', 1.1);
    const eyes = [-1, 1].map((k) => ({ ball: put(head, new THREE.SphereGeometry(0.0021, 12, 6), gold, [k * 0.0041, 0.0008, 0.0084]), light: halo(head, '#FF8A20', 0.02, [k * 0.0041, 0.0008, 0.0115], 0) }));
    const dust = motes(works, 26, '#FFC070');

    // The flower: shavings of pale wood, curled as the plane left them.
    const flower = group(box);
    const grain = canvasTex(64, 256, (pen, w, hh) => { pen.fillStyle = '#EBC58C'; pen.fillRect(0, 0, w, hh); for (let k = 0; k < 26; k += 1) { pen.fillStyle = 'rgba(' + (k % 3 ? '150,92,40,' : '255,236,190,') + (0.1 + 0.25 * hash(k)) + ')'; pen.fillRect(hash(k * 3) * w, 0, 1 + hash(k * 5) * 3, hh); } });
    const shaved = mat('#DDB27C', { map: grain, rough: 0.7, side: THREE.DoubleSide, shine: 0.6 });
    const bloom = group(flower, [0, 0.009, 0.004], [0.5, 0, 0]);
    const f = crew(bloom);
    for (let k = 0; k < 8; k += 1) f.put(shaved, curl(0.036, 0.0125, 0.72), [0, 0, 0], [0, (k / 8) * TAU, 0]);
    for (let k = 0; k < 6; k += 1) f.put(shaved, curl(0.027, 0.01, 0.75), [0, 0.0022, 0], [-0.35, ((k + 0.5) / 6) * TAU, 0]);
    for (let k = 0; k < 4; k += 1) f.put(shaved, curl(0.018, 0.007, 0.8), [0, 0.004, 0], [-0.75, ((k + 0.2) / 4) * TAU, 0]);
    f.done();
    const twig = crew(flower);
    twig.put(wood, bar([[0, 0.007, 0.002], [0.002, 0.0035, -0.012], [0.006, 0.0018, -0.028], [0.007, 0.0016, -0.043]], 0.0011, 10, 5));
    twig.put(shaved, curl(0.02, 0.008, 0.3), [0.004, 0.002, -0.022], [0, 2.1, 0]);
    twig.done();
    flower.visible = false;

    const v = { lid: [0, 0, 0, 0], leaf: 0, rise: 0, stem: 0, bloom: 0, look: 0, eyes: 0, heart: 0, spin: 0.12, press: 0, gift: 0, giftUp: 0 };
    const state = { step: 0, round: 0, angle: 0, hush: 0, want: 0.12, dust: 0 };
    const yaw = spring(0, 9, 0.62);
    const pitch = spring(1.35, 9, 0.7);
    const nod = { v: 0 };
    const o = new THREE.Object3D();
    const go = (name, to, seconds, wait = 0, how = ease) => { let from = null; play.go(seconds, (p) => { from ??= v[name]; v[name] = p === 1 ? to : mix(from, to, how(p)); }, wait); };
    const leafLid = (k, to, seconds, wait, how) => { let from = null; play.go(seconds, (p) => { from ??= v.lid[k]; v.lid[k] = p === 1 ? to : mix(from, to, how(p)); }, wait); };

    const open = () => {
      // The flower it gave last time goes back in, to be planed again.
      if (v.gift) { go('giftUp', 1, 0.3); play.go(0.3, (p) => { flower.scale.setScalar(1 - ease(p)); if (p === 1) { v.gift = 0; v.giftUp = 0; } }, 0.55); sounds.air(2400, { len: 0.2, level: 0.03 }); }
      state.want = 2.6;
      sounds.ratchet(26, 0.05, { level: 0.03, f: 2200 });
      sounds.struck(330, { at: 0.5, of: 'wood', level: 0.12 });
      [0, 2, 1, 3].forEach((k, n) => { leafLid(k, 1, 0.85, 0.6 + n * 0.13, back); sounds.struck(520 + n * 70, { at: 0.95 + n * 0.13, of: 'tin', level: 0.02 }); });
      go('leaf', 1, 1.3, 1.05, back);
      go('rise', 1, 1.7, 1.15, back);
      sounds.tone(150, { at: 1.1, to: 300, len: 1.4, level: 0.04, wave: 'triangle' });
      sounds.tune([0, 4, 7, 11, 14], 0.16, 660, { at: 1.5, level: 0.03 });
      play.at(2.9, () => { state.want = 0.9; sounds.click(0, 0.05, 1800); });
    };
    const rise = () => {
      sounds.ratchet(18, 0.06, { level: 0.03, f: 3000, more: 0.98 });
      go('stem', 1, 1.25, 0, back);
      go('bloom', 1, 1.9, 0.95, out2);
      go('heart', 1, 1.0, 1.5);
      sounds.tune([0, 3, 7, 10, 14, 19], 0.2, 784, { at: 1.0, level: 0.035, of: 'glass' });
      play.at(1.0, () => { state.dust = 1; });
    };
    const refuse = () => {
      go('press', 1, 0.5);
      sounds.tone(70, { to: 48, len: 0.5, level: 0.1 });
      play.at(0.5, () => { state.want = 0; state.hush = 1; v.spin = 0; sounds.click(0, 0.07, 1400); });
      go('heart', 0, 0.35, 0.45);
      go('look', 1, 0.9, 1.0);
      go('eyes', 1, 0.8, 1.7);
      sounds.tone(392, { at: 1.8, len: 1.8, level: 0.03, attack: 0.6 });
      sounds.tone(494, { at: 2.1, len: 1.7, level: 0.022, attack: 0.6 });
      go('press', 0, 0.9, 2.3);
    };
    const shut = () => {
      // No. Left, right, and left again.
      play.go(1.7, (p) => { nod.v = Math.sin(p * TAU * 1.5) * 0.78 * (1 - p) ** 0.4 * clamp(p * 9); if (p === 1) nod.v = 0; });
      [0.1, 0.62, 1.16].forEach((at, k) => sounds.tone(k % 2 ? 294 : 330, { at, to: k % 2 ? 277 : 311, len: 0.3, level: 0.035, wave: 'triangle', attack: 0.04 }));
      go('eyes', 0, 0.35, 1.75);
      go('bloom', 0, 0.9, 1.9);
      go('look', 0, 0.7, 1.9);
      go('stem', 0, 0.9, 2.5);
      play.at(2.2, () => { state.hush = 0; state.want = 1.8; sounds.ratchet(24, 0.055, { level: 0.028, f: 2400 }); });
      go('rise', 0, 1.0, 2.9);
      go('leaf', 0, 0.9, 3.1);
      // The lid comes to, waits, and through the gap comes something else.
      for (let k = 0; k < 4; k += 1) leafLid(k, 0.34, 0.7, 3.6 + k * 0.08, ease);
      play.at(4.3, () => { v.gift = 1; v.giftUp = -1; flower.visible = true; sounds.tune([7, 12, 16], 0.14, 784, { level: 0.04 }); });
      play.go(0.4, (p) => { flower.scale.setScalar(ease(p)); }, 4.3);
      go('giftUp', 1, 0.8, 4.3, back);
      for (let k = 0; k < 4; k += 1) { leafLid(k, 0, 0.38, 5.15 + k * 0.16, (p) => p * p); sounds.struck(240 + k * 22, { at: 5.5 + k * 0.16, of: 'wood', level: 0.09 }); }
      go('giftUp', 0, 0.55, 6.15, bounce);
      sounds.air(1800, { at: 6.35, len: 0.12, level: 0.03 });
      play.at(6.4, () => { state.want = 0.12; });
    };
    const out2 = (p) => 1 - (1 - p) ** 2.4;
    const lines = ['It could end everything. It would rather not', 'There is a button. There is always a button', 'The big red one. Go on, press it', 'It is looking at you. Kindly'];
    const after = ['No. Have a flower', 'Still no. Another flower', 'It has all day, and plenty of wood'];
    return {
      group: g,
      line: () => (state.step === 0 && state.round ? after[(state.round - 1) % 3] : lines[state.step]),
      click() {
        if (play.busy) return;
        [open, rise, refuse, shut][state.step]();
        state.step = (state.step + 1) % 4;
        if (state.step === 0) state.round += 1;
      },
      frame(t, dt, ctx) {
        play.tick(t);
        dt = Math.min(dt, 0.1);
        // The wheels gather way and run down; a sonic near by hurries them.
        v.spin += (state.want + (state.hush ? 0 : (ctx.buzz ?? 0) * 3) - v.spin) * (1 - Math.exp(-dt * (state.hush ? 30 : 2.2)));
        state.angle += v.spin * dt;
        const a = state.angle;
        // The wheels of the sides turned away from whoever looks are left out.
        if (ctx.eye) for (const { side, out } of dials) side.visible = ctx.eye.x * out[0] + ctx.eye.z * out[1] > W - 0.01;
        dials.forEach(({ outer, inner }, k) => { const way = k % 2 ? -1 : 1; outer.rotation.z = a * 0.7 * way; inner.rotation.z = -a * 1.1 * way; });
        for (const { w, speed } of wheels) w.rotation.z = a * speed * 1.6;
        for (let k = 0; k < 4; k += 1) {
          const s = (k * Math.PI) / 2;
          o.position.set(Math.sin(s) * h, TOP, Math.cos(s) * h);
          o.rotation.set(0, s, 0);
          o.rotateX(v.lid[k] * 2.32);
          o.scale.setScalar(1);
          o.updateMatrix();
          for (const m of lid) m.setMatrixAt(k, o.matrix);
        }
        for (const m of lid) m.instanceMatrix.needsUpdate = true;
        // A heart, two beats and a rest; quicker while somebody aboard waits for an answer.
        const pace = ctx.waiting ? 1.5 : 0.85;
        const b = (t * pace) % 1;
        const pulse = state.hush ? 0 : Math.exp(-(((b - 0.12) / 0.06) ** 2)) + 0.7 * Math.exp(-(((b - 0.36) / 0.07) ** 2));
        glow.color.set('#FF2A18').multiplyScalar(state.hush ? 0.08 : 0.3 + 0.9 * pulse);
        seam.material.opacity = (0.07 + 0.36 * pulse) * (1 - clamp(v.lid[0] * 3)) * (v.gift ? 0.5 : 1);
        works.visible = v.lid[0] > 0.02 || v.leaf > 0.01;
        flower.visible = v.gift > 0;
        flower.position.set(0, TOP + 0.0085 + (v.giftUp < 0 ? v.giftUp * 0.03 : v.giftUp * 0.034), 0.004);
        flower.rotation.set(v.giftUp > 0 ? v.giftUp * 0.45 : 0, 0.5 + (v.giftUp > 0 ? v.giftUp * 0.5 : 0), 0);
        if (!works.visible) return;
        for (let k = 0; k < 8; k += 1) {
          const s = (k / 8) * TAU + TAU / 16;
          const mine = clamp(v.leaf * 1.25 - (k % 2) * 0.25, 0, 1.2);
          o.position.set(Math.sin(s) * 0.0545, 0.139, Math.cos(s) * 0.0545);
          o.rotation.set(0, s, 0);
          o.rotateX(mix(-1.5, 0.26 + (k % 2) * 0.2, mine));
          o.scale.setScalar(mix(0.82, 1, clamp(mine)));
          o.updateMatrix();
          leaves.setMatrixAt(k, o.matrix);
        }
        leaves.instanceMatrix.needsUpdate = true;
        storeys.forEach(({ s, y }, k) => { s.position.y = mix(0.117 + k * 0.004, y, v.rise); s.scale.setScalar(mix(0.8, 1, clamp(v.rise))); });
        stem.visible = v.stem > 0.01;
        stem.position.y = mix(0.13, 0.243, v.stem) - 0.006 * v.press;
        // It looks up like a flower, until it looks at you.
        const eye = ctx.eye;
        const [dx, dy, dz] = eye ? [eye.x, eye.y - stem.position.y, eye.z] : [0, 1, 1];
        const near = v.look;
        yaw.to = Math.atan2(dx, dz);
        pitch.to = mix(1.05, clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.2, 1.4), near);
        if (Math.abs(yaw.to - yaw.value) > Math.PI) yaw.value += Math.sign(yaw.to - yaw.value) * TAU;
        yaw.tick(dt); pitch.tick(dt);
        head.rotation.set(-pitch.value, yaw.value + nod.v, nod.v * 0.12);
        petals.forEach((p, k) => {
          const mine = clamp(v.bloom * 1.5 - p.row * 0.25);
          const breath = state.hush ? 0 : 0.03 * pulse * v.heart;
          o.position.set(-Math.sin(p.a) * p.root, Math.cos(p.a) * p.root, 0);
          o.rotation.set(0, 0, p.a);
          o.rotateX(Math.PI / 2 - mix(-0.2, p.open, mine) - breath);
          o.scale.setScalar((p.long / 0.03) * mix(0.62, 1, mine));
          o.updateMatrix();
          rose.setMatrixAt(k, o.matrix);
        });
        rose.instanceMatrix.needsUpdate = true;
        const live = v.heart * (0.45 + 0.75 * pulse);
        jewel.emissiveIntensity = 0.1 + 0.36 * live;
        heart.scale.setScalar(Math.max(0.001, v.heart * (0.85 + 0.25 * pulse)));
        heartInk.color.set('#FF3A24').multiplyScalar(0.5 + live);
        beat.material.opacity = 0.4 * live;
        // The eyes blink, now and then.
        const wink = 1 - bump(clamp(((t % 3.7) - 3.5) / 0.18));
        for (const { ball, light } of eyes) { ball.visible = v.eyes > 0.01; ball.scale.set(1, Math.max(0.05, v.eyes * wink), 0.6); light.material.opacity = 0.6 * v.eyes * wink; }
        // Gold dust in the light of it, that hangs where it is when all stops.
        state.dust = v.bloom;
        for (let k = 0; k < dust.n; k += 1) { const u = (a * 0.05 * (1 + hash(k)) + hash(k * 3)) % 1; const s = hash(k * 7) * TAU + a * 0.2; const r = 0.02 + 0.045 * hash(k * 5); dust.set(k, Math.sin(s) * r, 0.17 + u * 0.12, Math.cos(s) * r, 0.0022, state.dust * 0.7 * bump(u)); }
        dust.done();
      },
    };
  },
};
